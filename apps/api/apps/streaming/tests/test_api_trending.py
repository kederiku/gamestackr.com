"""Tests de l'action `GET /v1/playlists/trending/`.

Classe les playlists visibles par nombre de WatchSession récentes (engagement).
`updated_at` est `auto_now` → pour simuler des sessions anciennes on backdate via
`QuerySet.update()` (qui bypasse `auto_now`).
"""

from datetime import timedelta

import pytest
from django.utils import timezone
from streaming.models import Playlist, Video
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
