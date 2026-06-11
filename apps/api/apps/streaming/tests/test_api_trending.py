"""Tests de l'action `GET /v1/playlists/trending/`.

Classe les playlists visibles par nombre de WatchSession récentes (engagement).
`updated_at` est `auto_now` → pour simuler des sessions anciennes on backdate via
`QuerySet.update()` (qui bypasse `auto_now`).

Les tests du chemin « caché » (cache_path_*) vérifient le comportement de la vue
quand une liste d'ids est déjà en cache : invariant de modération (playlist masquée
ou supprimée après mise en cache), absence de recalcul dans la fenêtre TTL.
"""

from datetime import timedelta
from unittest.mock import patch

import pytest
from django.utils import timezone
from streaming.models import Playlist, Video
from streaming.services import PlaylistService
from watch_history.models import WatchSession


def _watch(user, video, *, days_ago: int = 0) -> WatchSession:
    """Crée une WatchSession et (optionnellement) backdate son `updated_at`."""
    ws = WatchSession.objects.create(user=user, video=video, progress_seconds=10)
    if days_ago:
        WatchSession.objects.filter(pk=ws.pk).update(
            updated_at=timezone.now() - timedelta(days=days_ago)
        )
    return ws


@pytest.fixture
def hades_playlist(db, creator_bob, game_hades) -> Playlist:
    playlist = Playlist.objects.create(name="Hades Run", creator=creator_bob, game=game_hades)
    Video.objects.create(
        playlist=playlist, youtube_id="hades000001", duration_seconds=500, title="Run 1", order=0
    )
    return playlist


@pytest.mark.django_db
def test_trending_orders_by_recent_session_count(
    api_client, user_alice, user_bob, witcher_playlist, hades_playlist
):
    """La playlist avec le plus de sessions récentes remonte en premier."""
    witcher_v1 = witcher_playlist.videos.order_by("order").first()
    hades_v1 = hades_playlist.videos.first()

    # Hades : 2 sessions récentes ; Witcher : 1 → Hades doit passer devant.
    _watch(user_alice, hades_v1)
    _watch(user_bob, hades_v1)
    _watch(user_alice, witcher_v1)

    response = api_client.get("/v1/playlists/trending/")
    assert response.status_code == 200
    ids = [p["id"] for p in response.json()]
    assert ids == [hades_playlist.id, witcher_playlist.id]


@pytest.mark.django_db
def test_trending_excludes_playlists_without_recent_sessions(
    api_client, user_alice, witcher_playlist, hades_playlist
):
    """Une playlist sans session récente n'apparaît pas (pas de bruit 0-vue)."""
    _watch(user_alice, hades_playlist.videos.first())

    ids = [p["id"] for p in api_client.get("/v1/playlists/trending/").json()]
    assert ids == [hades_playlist.id]
    assert witcher_playlist.id not in ids


@pytest.mark.django_db
def test_trending_timeframe_window(api_client, user_alice, witcher_playlist, hades_playlist):
    """`timeframe=month` (30j) inclut une session de 10j que `week` (7j) exclut."""
    _watch(user_alice, hades_playlist.videos.first(), days_ago=10)

    week_ids = [p["id"] for p in api_client.get("/v1/playlists/trending/").json()]
    assert hades_playlist.id not in week_ids  # 10j > 7j

    month_ids = [p["id"] for p in api_client.get("/v1/playlists/trending/?timeframe=month").json()]
    assert hades_playlist.id in month_ids  # 10j < 30j


@pytest.mark.django_db
def test_trending_invalid_timeframe_falls_back_to_week(api_client, user_alice, hades_playlist):
    """Une valeur inconnue de `timeframe` retombe sur la fenêtre 'week'."""
    _watch(user_alice, hades_playlist.videos.first(), days_ago=10)  # hors fenêtre week
    ids = [p["id"] for p in api_client.get("/v1/playlists/trending/?timeframe=bogus").json()]
    assert ids == []


@pytest.mark.django_db
def test_trending_excludes_invisible_playlists(api_client, user_alice, hades_playlist):
    """Une playlist `is_visible=False` est exclue même avec des sessions récentes."""
    _watch(user_alice, hades_playlist.videos.first())
    hades_playlist.is_visible = False
    hades_playlist.save(update_fields=["is_visible"])

    assert api_client.get("/v1/playlists/trending/").json() == []


@pytest.mark.django_db
def test_trending_row_shape(api_client, user_alice, hades_playlist):
    """Forme slim PlaylistRowSerializer : id, name, game, first_video_youtube_id."""
    _watch(user_alice, hades_playlist.videos.first())
    row = api_client.get("/v1/playlists/trending/").json()[0]
    assert set(row.keys()) == {"id", "name", "game", "first_video_youtube_id"}
    assert row["first_video_youtube_id"] == "hades000001"
    assert row["game"]["name"] == "Hades"


# ---------------------------------------------------------------------------
# Chemin CACHÉ du trending : list d'ids en cache, réhydratation par
# row_playlists_by_ids. Ces tests s'assurent que l'invariant de modération
# (re-filtre `.visible()`) est respecté et que le cache persiste correctement
# entre deux requêtes d'un même test (fixture _isolated_cache du conftest
# racine vide le cache AVANT chaque test, pas entre les requêtes).
# ---------------------------------------------------------------------------


@pytest.mark.django_db
def test_cache_path_hidden_playlist_removed_from_response(api_client, user_alice, hades_playlist):
    """Une playlist masquée APRÈS la mise en cache n'apparaît pas lors du 2e GET.

    Comportement attendu : row_playlists_by_ids re-filtre .visible() à la
    lecture — une playlist devenue is_visible=False disparaît sans qu'on
    attende l'expiration du TTL (10 min).
    """
    _watch(user_alice, hades_playlist.videos.first())

    # 1er GET : peuple le cache avec l'id de hades_playlist.
    r1 = api_client.get("/v1/playlists/trending/")
    assert r1.status_code == 200
    assert any(p["id"] == hades_playlist.id for p in r1.json())

    # On masque la playlist APRÈS la mise en cache.
    hades_playlist.is_visible = False
    hades_playlist.save(update_fields=["is_visible"])

    # 2e GET dans la fenêtre TTL : le cache contient encore l'id, mais
    # row_playlists_by_ids filtre les invisibles → réponse vide.
    r2 = api_client.get("/v1/playlists/trending/")
    assert r2.status_code == 200
    assert not any(p["id"] == hades_playlist.id for p in r2.json())


@pytest.mark.django_db
def test_cache_path_deleted_playlist_ignored_silently(api_client, user_alice, hades_playlist):
    """Une playlist SUPPRIMÉE après la mise en cache est ignorée silencieusement.

    row_playlists_by_ids construit un dict {id: playlist} depuis .visible() ;
    les ids absents du dict (playlist supprimée) sont simplement ignorés lors
    du `[by_id[pid] for pid in playlist_ids if pid in by_id]` — pas de KeyError.
    """
    _watch(user_alice, hades_playlist.videos.first())

    # 1er GET : peuple le cache.
    r1 = api_client.get("/v1/playlists/trending/")
    assert any(p["id"] == hades_playlist.id for p in r1.json())

    # Suppression après mise en cache.
    hades_playlist_id = hades_playlist.id
    hades_playlist.delete()

    # 2e GET dans la fenêtre TTL : pas de crash, id ignoré.
    r2 = api_client.get("/v1/playlists/trending/")
    assert r2.status_code == 200
    assert not any(p["id"] == hades_playlist_id for p in r2.json())


@pytest.mark.django_db
def test_cache_path_no_recompute_within_ttl(api_client, user_alice, hades_playlist):
    """Le 2e GET dans la fenêtre TTL ne recalcule pas l'agrégation.

    On patche PlaylistService.trending_queryset et on vérifie qu'il n'est
    appelé qu'une seule fois (lors du 1er GET qui remplit le cache) et pas
    lors du 2e GET (qui lit la liste d'ids depuis le cache).
    """
    _watch(user_alice, hades_playlist.videos.first())

    with patch.object(
        PlaylistService, "trending_queryset", wraps=PlaylistService.trending_queryset
    ) as mock_trending:
        # 1er GET : cache miss → trending_queryset est appelé.
        api_client.get("/v1/playlists/trending/")
        assert mock_trending.call_count == 1

        # 2e GET dans la fenêtre TTL : cache hit → trending_queryset PAS rappelé.
        api_client.get("/v1/playlists/trending/")
        assert mock_trending.call_count == 1


# ---------------------------------------------------------------------------
# Tests unitaires directs de PlaylistService.row_playlists_by_ids.
# ---------------------------------------------------------------------------


@pytest.mark.django_db
def test_row_playlists_by_ids_empty_list_returns_empty(db):
    """Liste vide en entrée → liste vide en sortie, sans requête DB."""
    result = PlaylistService.row_playlists_by_ids([])
    assert result == []


@pytest.mark.django_db
def test_row_playlists_by_ids_preserves_input_order(creator_alice, game_witcher, game_hades):
    """L'ordre de la liste d'ids fournie est PRÉSERVÉ, indépendamment de
    l'ordre de création ou de tri naturel des playlists en base.
    """
    # Créer deux playlists dans un ordre connu.
    p1 = Playlist.objects.create(name="P1", creator=creator_alice, game=game_witcher)
    Video.objects.create(
        playlist=p1, youtube_id="p1_vid001", duration_seconds=60, title="V1", order=0
    )
    p2 = Playlist.objects.create(name="P2", creator=creator_alice, game=game_hades)
    Video.objects.create(
        playlist=p2, youtube_id="p2_vid001", duration_seconds=60, title="V1", order=0
    )

    # On demande dans l'ordre INVERSE de leur created_at (p2 en premier).
    result = PlaylistService.row_playlists_by_ids([p2.id, p1.id])
    assert [p.id for p in result] == [p2.id, p1.id]


@pytest.mark.django_db
def test_row_playlists_by_ids_filters_invisible(creator_alice, game_witcher, game_hades):
    """Les playlists non visibles sont exclues du résultat même si leur id est
    dans la liste fournie.
    """
    visible = Playlist.objects.create(
        name="Visible", creator=creator_alice, game=game_witcher, is_visible=True
    )
    Video.objects.create(
        playlist=visible, youtube_id="vis_vid01", duration_seconds=60, title="V1", order=0
    )
    hidden = Playlist.objects.create(
        name="Hidden", creator=creator_alice, game=game_hades, is_visible=False
    )
    Video.objects.create(
        playlist=hidden, youtube_id="hid_vid01", duration_seconds=60, title="V1", order=0
    )

    result = PlaylistService.row_playlists_by_ids([visible.id, hidden.id])
    result_ids = [p.id for p in result]
    assert visible.id in result_ids
    assert hidden.id not in result_ids
