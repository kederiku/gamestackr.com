import pytest


@pytest.mark.django_db
def test_list_returns_creators(api_client, creator_alice, creator_bob):
    response = api_client.get("/v1/creators/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    slugs = {c["slug"] for c in body["results"]}
    assert slugs == {"alice-plays", "bob-streams"}


@pytest.mark.django_db
def test_detail_by_slug(api_client, creator_alice):
    response = api_client.get("/v1/creators/alice-plays/")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Alice Plays"
    assert data["channel_url"] == "https://youtube.com/@aliceplays"
    assert data["avatar_url"] == "https://yt3.example.com/alice.jpg"


@pytest.mark.django_db
def test_detail_unknown_slug_returns_404(api_client):
    response = api_client.get("/v1/creators/does-not-exist/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_search_by_name(api_client, creator_alice, creator_bob):
    response = api_client.get("/v1/creators/?search=alice")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()["results"]}
    assert slugs == {"alice-plays"}


@pytest.mark.django_db
def test_detail_exposes_stats(api_client, creator_alice, game_witcher, game_hades):
    """Le retrieve annote 4 stats : playlists/videos count, durée totale,
    et jeux uniques couverts (cf. CreatorViewSet.get_queryset)."""
    from streaming.models import Playlist, Video

    # 2 playlists d'Alice : une sur Witcher (2 vidéos), une sur Hades (1 vidéo).
    # Total : 2 playlists, 3 vidéos, 2 jeux uniques, 3600s cumulés.
    p1 = Playlist.objects.create(name="W Run", creator=creator_alice, game=game_witcher)
    p2 = Playlist.objects.create(name="H Run", creator=creator_alice, game=game_hades)
    Video.objects.create(playlist=p1, youtube_id="v1", title="V1", duration_seconds=1800)
    Video.objects.create(playlist=p1, youtube_id="v2", title="V2", duration_seconds=1200)
    Video.objects.create(playlist=p2, youtube_id="v3", title="V3", duration_seconds=600)

    response = api_client.get("/v1/creators/alice-plays/")
    body = response.json()
    assert body["playlists_count"] == 2
    assert body["videos_count"] == 3
    assert body["total_duration_seconds"] == 3600
    assert body["unique_games_count"] == 2


@pytest.mark.django_db
def test_detail_stats_exclude_invisible_playlists(api_client, creator_alice, game_witcher):
    """Les playlists is_visible=False sont exclues des stats — cohérence
    avec PlaylistViewSet qui les masque."""
    from streaming.models import Playlist, Video

    visible = Playlist.objects.create(
        name="V", creator=creator_alice, game=game_witcher, is_visible=True
    )
    hidden = Playlist.objects.create(
        name="H", creator=creator_alice, game=game_witcher, is_visible=False
    )
    Video.objects.create(playlist=visible, youtube_id="v1", title="V", duration_seconds=900)
    Video.objects.create(playlist=hidden, youtube_id="h1", title="H", duration_seconds=999)

    response = api_client.get("/v1/creators/alice-plays/")
    body = response.json()
    assert body["playlists_count"] == 1
    assert body["videos_count"] == 1
    assert body["total_duration_seconds"] == 900
    assert body["unique_games_count"] == 1


@pytest.mark.django_db
def test_detail_stats_null_when_no_playlists(api_client, creator_alice):
    """Si aucune playlist visible, les stats sont `null` (Subquery → None).
    Le frontend doit gérer ce cas (fallback : pas afficher la meta line)."""
    response = api_client.get("/v1/creators/alice-plays/")
    body = response.json()
    assert body["playlists_count"] is None
    assert body["videos_count"] is None
    assert body["total_duration_seconds"] is None
    assert body["unique_games_count"] is None


@pytest.mark.django_db
def test_games_action_returns_unique_games_alpha(
    api_client, creator_alice, game_witcher, game_hades
):
    """L'action /creators/<slug>/games/ retourne les jeux uniques couverts,
    triés alpha. Sert d'index pour l'autocomplete de la fiche créateur."""
    from streaming.models import Playlist

    Playlist.objects.create(name="P1", creator=creator_alice, game=game_witcher)
    Playlist.objects.create(name="P2", creator=creator_alice, game=game_witcher)  # doublon
    Playlist.objects.create(name="P3", creator=creator_alice, game=game_hades)

    response = api_client.get("/v1/creators/alice-plays/games/")
    assert response.status_code == 200
    names = [g["name"] for g in response.json()]
    # Dédoublonné (witcher 2× → 1 entrée) + trié alpha (Hades < Witcher).
    assert names == ["Hades", "The Witcher 3"]


@pytest.mark.django_db
def test_games_action_excludes_invisible_playlists(
    api_client, creator_alice, game_witcher, game_hades
):
    """Les jeux ne dépendant que de playlists is_visible=False sont
    invisibles aussi (cohérence avec PlaylistViewSet)."""
    from streaming.models import Playlist

    Playlist.objects.create(name="V", creator=creator_alice, game=game_witcher, is_visible=True)
    Playlist.objects.create(name="H", creator=creator_alice, game=game_hades, is_visible=False)

    response = api_client.get("/v1/creators/alice-plays/games/")
    slugs = {g["slug"] for g in response.json()}
    assert slugs == {"the-witcher-3"}


@pytest.mark.django_db
def test_games_action_404_for_unknown_creator(api_client):
    response = api_client.get("/v1/creators/does-not-exist/games/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_list_min_playlists_filters_eligible_creators(
    api_client, creator_alice, creator_bob, game_hades
):
    """Le filtre `?min_playlists=N` ne renvoie que les creators ayant ≥ N
    playlists visibles — alimente les rangs creator de la home (seuil 15)."""
    from streaming.models import Creator, Playlist

    eve = Creator.objects.create(name="Eve VOD", channel_url="https://youtube.com/@eve")

    # Alice : 2 visibles → exclue
    for i in range(2):
        Playlist.objects.create(name=f"A{i}", creator=creator_alice, game=game_hades)
    # Bob : 4 visibles → exclu (sous seuil)
    for i in range(4):
        Playlist.objects.create(name=f"B{i}", creator=creator_bob, game=game_hades)
    # Eve : 5 visibles + 2 cachées → éligible au seuil 5 mais pas 6
    for i in range(5):
        Playlist.objects.create(name=f"E{i}", creator=eve, game=game_hades, is_visible=True)
    for i in range(2):
        Playlist.objects.create(name=f"Eh{i}", creator=eve, game=game_hades, is_visible=False)

    response = api_client.get("/v1/creators/?min_playlists=5")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()["results"]}
    assert slugs == {"eve-vod"}

    response = api_client.get("/v1/creators/?min_playlists=6")
    assert response.json()["results"] == []


@pytest.mark.django_db
def test_row_playlists_returns_first_video_per_playlist(
    api_client, creator_alice, game_witcher, game_hades
):
    """L'action row-playlists renvoie un échantillon slim avec game +
    first_video_youtube_id (ordre `order` ascendant)."""
    from streaming.models import Playlist, Video

    p1 = Playlist.objects.create(name="W", creator=creator_alice, game=game_witcher)
    Video.objects.create(playlist=p1, youtube_id="first1", title="V0", duration_seconds=60, order=0)
    Video.objects.create(
        playlist=p1, youtube_id="second1", title="V1", duration_seconds=60, order=1
    )
    p2 = Playlist.objects.create(name="H", creator=creator_alice, game=game_hades)
    Video.objects.create(playlist=p2, youtube_id="onlyh", title="H0", duration_seconds=60, order=0)

    response = api_client.get("/v1/creators/alice-plays/row-playlists/")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    by_pid = {p["id"]: p for p in data}
    assert by_pid[p1.id]["first_video_youtube_id"] == "first1"
    assert by_pid[p1.id]["game"]["slug"] == "the-witcher-3"
    assert by_pid[p2.id]["first_video_youtube_id"] == "onlyh"


@pytest.mark.django_db
def test_row_playlists_excludes_hidden_and_empty(
    api_client, creator_alice, game_witcher, game_hades
):
    """is_visible=False ou playlist sans vidéo → exclues du tirage."""
    from streaming.models import Playlist, Video

    visible = Playlist.objects.create(name="V", creator=creator_alice, game=game_witcher)
    Video.objects.create(playlist=visible, youtube_id="v0", title="V", duration_seconds=60, order=0)
    Playlist.objects.create(
        name="Hidden", creator=creator_alice, game=game_witcher, is_visible=False
    )
    Playlist.objects.create(name="Empty", creator=creator_alice, game=game_hades)  # 0 vidéo

    response = api_client.get("/v1/creators/alice-plays/row-playlists/")
    ids = [p["id"] for p in response.json()]
    assert ids == [visible.id]


@pytest.mark.django_db
def test_row_playlists_respects_limit(api_client, creator_alice, game_hades):
    """`?limit=N` cap le tirage. Default 15, max 25."""
    from streaming.models import Playlist, Video

    for i in range(20):
        p = Playlist.objects.create(name=f"P{i}", creator=creator_alice, game=game_hades)
        Video.objects.create(playlist=p, youtube_id=f"yt{i}", title=f"V{i}", duration_seconds=60)

    response = api_client.get("/v1/creators/alice-plays/row-playlists/?limit=10")
    assert len(response.json()) == 10

    response = api_client.get("/v1/creators/alice-plays/row-playlists/")
    assert len(response.json()) == 15

    # Cap supérieur à 25
    response = api_client.get("/v1/creators/alice-plays/row-playlists/?limit=999")
    assert len(response.json()) == 20  # 20 dispo, 25 demandés clampés mais on en a que 20


@pytest.mark.django_db
def test_row_playlists_404_for_unknown_creator(api_client):
    response = api_client.get("/v1/creators/does-not-exist/row-playlists/")
    assert response.status_code == 404
