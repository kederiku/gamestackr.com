import pytest
from streaming.models import Playlist, Video


@pytest.mark.django_db
def test_list_includes_nested_relations(api_client, witcher_playlist):
    response = api_client.get("/v1/playlists/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 1
    playlist = body["results"][0]
    assert playlist["name"] == "Witcher Walkthrough"
    # creator nested
    assert playlist["creator"]["name"] == "Alice Plays"
    assert playlist["creator"]["channel_url"].startswith("https://youtube.com/")
    # game nested (from catalogs)
    assert playlist["game"]["name"] == "The Witcher 3"
    # videos ordered
    titles = [v["title"] for v in playlist["videos"]]
    assert titles == ["Partie 1", "Partie 2"]


@pytest.mark.django_db
def test_detail_by_id(api_client, witcher_playlist):
    response = api_client.get(f"/v1/playlists/{witcher_playlist.id}/")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == witcher_playlist.id
    assert len(data["videos"]) == 2


@pytest.mark.django_db
def test_list_caps_videos_but_detail_returns_all(api_client, creator_alice, game_witcher):
    """La list borne `videos` à PLAYLIST_LIST_VIDEOS_CAP (payload), mais
    `videos_count` reste le total exact et le détail renvoie tout."""
    from streaming.serializers import PLAYLIST_LIST_VIDEOS_CAP

    playlist = Playlist.objects.create(name="Long run", creator=creator_alice, game=game_witcher)
    total = PLAYLIST_LIST_VIDEOS_CAP + 5
    Video.objects.bulk_create(
        Video(
            playlist=playlist,
            youtube_id=f"vid{i:08d}",
            duration_seconds=100,
            title=f"Ep {i}",
            order=i,
        )
        for i in range(total)
    )

    list_pl = api_client.get("/v1/playlists/").json()["results"][0]
    assert len(list_pl["videos"]) == PLAYLIST_LIST_VIDEOS_CAP
    assert list_pl["videos_count"] == total  # compteur non borné

    detail = api_client.get(f"/v1/playlists/{playlist.id}/").json()
    assert len(detail["videos"]) == total


@pytest.mark.django_db
def test_filter_by_creator_id(api_client, witcher_playlist, creator_bob, game_hades):
    # Add a 2nd playlist by bob
    bob_playlist = creator_bob.playlists.create(name="Hades Run", game=game_hades)

    response = api_client.get(f"/v1/playlists/?creator={witcher_playlist.creator.id}")
    assert response.status_code == 200
    ids = {p["id"] for p in response.json()["results"]}
    assert ids == {witcher_playlist.id}

    response = api_client.get(f"/v1/playlists/?creator={creator_bob.id}")
    ids = {p["id"] for p in response.json()["results"]}
    assert ids == {bob_playlist.id}


@pytest.mark.django_db
def test_filter_by_game_id(api_client, witcher_playlist, creator_bob, game_hades):
    creator_bob.playlists.create(name="Hades Run", game=game_hades)

    response = api_client.get(f"/v1/playlists/?game={witcher_playlist.game.id}")
    ids = {p["id"] for p in response.json()["results"]}
    assert ids == {witcher_playlist.id}


@pytest.mark.django_db
def test_combined_creator_and_game_filter(api_client, witcher_playlist):
    response = api_client.get(
        f"/v1/playlists/?creator={witcher_playlist.creator.id}&game={witcher_playlist.game.id}",
    )
    assert response.status_code == 200
    assert response.json()["count"] == 1


@pytest.mark.django_db
def test_filter_returns_empty_when_no_match(api_client, witcher_playlist):
    response = api_client.get("/v1/playlists/?creator=99999")
    assert response.status_code == 200
    assert response.json()["count"] == 0


@pytest.mark.django_db
def test_ordering_by_name(api_client, creator_alice, game_witcher, game_hades):
    creator_alice.playlists.create(name="Beta playlist", game=game_witcher)
    creator_alice.playlists.create(name="Alpha playlist", game=game_hades)

    response = api_client.get("/v1/playlists/?ordering=name")
    names = [p["name"] for p in response.json()["results"]]
    assert names == ["Alpha playlist", "Beta playlist"]


@pytest.mark.django_db
def test_detail_unknown_id_returns_404(api_client):
    response = api_client.get("/v1/playlists/99999/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_unauthenticated_access_allowed(api_client, witcher_playlist):
    """Permissions = AllowAny — confirmé."""
    response = api_client.get("/v1/playlists/")
    assert response.status_code == 200


@pytest.mark.django_db
def test_list_includes_videos_count_and_total_seconds(api_client, witcher_playlist):
    """Le list expose les agrégats — frontend les utilise pour les totaux affichés."""
    response = api_client.get("/v1/playlists/")
    body = response.json()
    playlist = body["results"][0]
    assert playlist["videos_count"] == 2
    # 1234 + 987 = 2221
    assert playlist["videos_total_seconds"] == 2221


@pytest.mark.django_db
def test_videos_action_returns_paginated_videos(api_client, witcher_playlist):
    """`/v1/playlists/{id}/videos/` retourne une page paginée des vidéos."""
    response = api_client.get(f"/v1/playlists/{witcher_playlist.id}/videos/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    titles = [v["title"] for v in body["results"]]
    assert titles == ["Partie 1", "Partie 2"]


@pytest.mark.django_db
def test_videos_action_404_on_unknown_playlist(api_client):
    response = api_client.get("/v1/playlists/99999/videos/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_videos_action_paginates_long_playlist(api_client, creator_alice, game_witcher):
    """Une playlist de 25 vidéos doit retourner 20/page (PAGE_SIZE default DRF)."""
    playlist = Playlist.objects.create(
        name="Long playlist", creator=creator_alice, game=game_witcher
    )
    for i in range(25):
        Video.objects.create(
            playlist=playlist,
            youtube_id=f"yt_{i:04d}",
            duration_seconds=60,
            title=f"Episode {i}",
            order=i,
        )
    response = api_client.get(f"/v1/playlists/{playlist.id}/videos/")
    body = response.json()
    assert body["count"] == 25
    assert len(body["results"]) == 20  # first page
    assert body["next"] is not None


@pytest.mark.django_db
def test_playlists_ordering_by_game_name(api_client, creator_alice, game_witcher, game_hades):
    """`?ordering=game__name` doit trier alpha par nom du jeu (Hades < Witcher)."""
    Playlist.objects.create(name="W", creator=creator_alice, game=game_witcher)
    Playlist.objects.create(name="H", creator=creator_alice, game=game_hades)

    response = api_client.get("/v1/playlists/?ordering=game__name")
    assert response.status_code == 200
    names = [p["game"]["name"] for p in response.json()["results"]]
    assert names == ["Hades", "The Witcher 3"]


@pytest.mark.django_db
def test_playlists_ordering_by_total_duration_desc(
    api_client, creator_alice, game_witcher, game_hades
):
    """`?ordering=-total_duration_seconds` doit trier par durée cumulée
    décroissante (s'appuie sur l'annotation Sum sur le queryset)."""
    p_short = Playlist.objects.create(name="Short", creator=creator_alice, game=game_hades)
    p_long = Playlist.objects.create(name="Long", creator=creator_alice, game=game_witcher)
    Video.objects.create(playlist=p_short, youtube_id="s1", duration_seconds=600, title="S")
    Video.objects.create(playlist=p_long, youtube_id="l1", duration_seconds=3600, title="L1")
    Video.objects.create(playlist=p_long, youtube_id="l2", duration_seconds=1800, title="L2")

    response = api_client.get("/v1/playlists/?ordering=-total_duration_seconds")
    names = [p["name"] for p in response.json()["results"]]
    assert names == ["Long", "Short"]


@pytest.mark.django_db
def test_playlists_filter_by_creator_and_game(
    api_client, creator_alice, creator_bob, game_witcher, game_hades
):
    """Cumul ?creator=X&game=Y : on ne renvoie que les playlists matchant
    les deux filtres."""
    Playlist.objects.create(name="A-Wit", creator=creator_alice, game=game_witcher)
    Playlist.objects.create(name="A-Had", creator=creator_alice, game=game_hades)
    Playlist.objects.create(name="B-Wit", creator=creator_bob, game=game_witcher)

    response = api_client.get(f"/v1/playlists/?creator={creator_alice.id}&game={game_witcher.id}")
    body = response.json()
    assert body["count"] == 1
    assert body["results"][0]["name"] == "A-Wit"
