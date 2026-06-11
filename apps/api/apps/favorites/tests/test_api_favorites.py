"""Tests de l'API favoris (`/v1/me/favorites/`) — toggle, list, destroy, clear, bulk.

Favoris unifiés jeux + VIDÉOS (épisodes de Let's Play), scopés à l'utilisateur.
"""

import pytest
from django.db import IntegrityError
from favorites.models import Favorite


# ─── toggle ───────────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_toggle_game_creates_then_removes(api_client, user_alice, game):
    api_client.force_authenticate(user_alice)

    r1 = api_client.post("/v1/me/favorites/toggle/", {"type": "game", "id": game.id}, format="json")
    assert r1.status_code == 201
    assert r1.json()["favorited"] is True
    assert Favorite.objects.filter(user=user_alice, game=game).exists()

    r2 = api_client.post("/v1/me/favorites/toggle/", {"type": "game", "id": game.id}, format="json")
    assert r2.status_code == 200
    assert r2.json()["favorited"] is False


@pytest.mark.django_db
def test_toggle_video_creates(api_client, user_alice, video):
    api_client.force_authenticate(user_alice)
    r = api_client.post(
        "/v1/me/favorites/toggle/", {"type": "video", "id": video.id}, format="json"
    )
    assert r.status_code == 201
    assert r.json()["favorited"] is True
    assert Favorite.objects.filter(user=user_alice, video=video).exists()


@pytest.mark.django_db
def test_toggle_video_of_hidden_playlist_404(api_client, user_alice, hidden_video):
    api_client.force_authenticate(user_alice)
    r = api_client.post(
        "/v1/me/favorites/toggle/", {"type": "video", "id": hidden_video.id}, format="json"
    )
    assert r.status_code == 404


@pytest.mark.django_db
def test_toggle_draft_game_404(api_client, user_alice, draft_game):
    api_client.force_authenticate(user_alice)
    r = api_client.post(
        "/v1/me/favorites/toggle/", {"type": "game", "id": draft_game.id}, format="json"
    )
    assert r.status_code == 404


@pytest.mark.django_db
def test_toggle_unknown_target_404(api_client, user_alice):
    api_client.force_authenticate(user_alice)
    r = api_client.post("/v1/me/favorites/toggle/", {"type": "video", "id": 99999}, format="json")
    assert r.status_code == 404


@pytest.mark.django_db
def test_toggle_requires_auth(api_client, game):
    r = api_client.post("/v1/me/favorites/toggle/", {"type": "game", "id": game.id}, format="json")
    assert r.status_code in (401, 403)


# ─── list ───────────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_list_returns_favorites_with_type_and_target(api_client, user_alice, game, video):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, video=video)
    api_client.force_authenticate(user_alice)

    body = api_client.get("/v1/me/favorites/").json()
    assert body["count"] == 2
    by_type = {f["type"]: f for f in body["results"]}
    assert set(by_type) == {"game", "video"}
    assert by_type["game"]["game"]["name"] == "The Witcher 3"
    assert by_type["game"]["video"] is None
    # La cible vidéo expose le NOM DE LA VIDÉO (subtitle), l'ID YouTube, la
    # playlist (URL lecteur) et le jeu (contexte).
    vid = by_type["video"]["video"]
    assert vid["name"] == "The Witcher 3 — Intro & premiers pas"
    assert vid["youtube_id"] == "vid000abc01"
    assert vid["playlist_id"] == video.playlist_id
    assert vid["game_name"] == "The Witcher 3"


@pytest.mark.django_db
def test_list_filter_by_type(api_client, user_alice, game, video):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, video=video)
    api_client.force_authenticate(user_alice)

    games = api_client.get("/v1/me/favorites/?type=game").json()
    assert {f["type"] for f in games["results"]} == {"game"}
    videos = api_client.get("/v1/me/favorites/?type=video").json()
    assert {f["type"] for f in videos["results"]} == {"video"}


@pytest.mark.django_db
def test_list_scoped_to_user(api_client, user_alice, user_bob, game):
    Favorite.objects.create(user=user_bob, game=game)
    api_client.force_authenticate(user_alice)
    assert api_client.get("/v1/me/favorites/").json()["count"] == 0


# ─── destroy / clear ──────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_destroy_by_pk(api_client, user_alice, video):
    fav = Favorite.objects.create(user=user_alice, video=video)
    api_client.force_authenticate(user_alice)
    assert api_client.delete(f"/v1/me/favorites/{fav.id}/").status_code == 204
    assert not Favorite.objects.filter(pk=fav.id).exists()


@pytest.mark.django_db
def test_cannot_destroy_other_users_favorite(api_client, user_alice, user_bob, video):
    fav = Favorite.objects.create(user=user_bob, video=video)
    api_client.force_authenticate(user_alice)
    assert api_client.delete(f"/v1/me/favorites/{fav.id}/").status_code == 404
    assert Favorite.objects.filter(pk=fav.id).exists()


@pytest.mark.django_db
def test_clear_all_and_by_type(api_client, user_alice, game, video):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, video=video)
    api_client.force_authenticate(user_alice)

    assert api_client.delete("/v1/me/favorites/clear/?type=game").status_code == 204
    assert Favorite.objects.filter(user=user_alice).count() == 1
    assert Favorite.objects.filter(user=user_alice, video=video).exists()

    assert api_client.delete("/v1/me/favorites/clear/").status_code == 204
    assert Favorite.objects.filter(user=user_alice).count() == 0


# ─── bulk (migration localStorage) ──────────────────────────────────────────────
@pytest.mark.django_db
def test_bulk_creates_skips_invalid_and_is_idempotent(
    api_client, user_alice, game, video, draft_game
):
    api_client.force_authenticate(user_alice)
    payload = [
        {"type": "game", "id": game.id},
        {"type": "video", "id": video.id},
        {"type": "game", "id": draft_game.id},  # dépublié → ignoré
        {"type": "video", "id": 99999},  # inexistant → ignoré
    ]
    r = api_client.post("/v1/me/favorites/bulk/", payload, format="json")
    assert r.status_code == 200
    assert len(r.json()) == 2
    assert Favorite.objects.filter(user=user_alice).count() == 2

    r2 = api_client.post("/v1/me/favorites/bulk/", payload, format="json")
    assert r2.status_code == 200
    assert Favorite.objects.filter(user=user_alice).count() == 2


# ─── contraintes modèle ─────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_unique_per_target(api_client, user_alice, video):
    Favorite.objects.create(user=user_alice, video=video)
    with pytest.raises(IntegrityError):
        Favorite.objects.create(user=user_alice, video=video)


@pytest.mark.django_db
def test_check_constraint_rejects_both_targets(user_alice, game, video):
    with pytest.raises(IntegrityError):
        Favorite.objects.create(user=user_alice, game=game, video=video)


@pytest.mark.django_db
def test_check_constraint_rejects_no_target(user_alice):
    with pytest.raises(IntegrityError):
        Favorite.objects.create(user=user_alice)


# ─── RGPD ────────────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_rgpd_export_includes_favorites(api_client, user_alice, game, video):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, video=video)
    api_client.force_authenticate(user_alice)

    data = api_client.get("/v1/me/export/").json()
    assert "favorites" in data
    types = {f["type"] for f in data["favorites"]}
    assert types == {"game", "video"}


# ─── pagination ───────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_favorites_page_size_param_is_honored(api_client, user_alice):
    """?page_size=N retourne exactement N favoris si plus de N existent.

    FavoritePagination expose page_size au client (défaut 100, max 200).
    Ce test verrouille la correction symétrique de WatchSessionPagination :
    sans page_size_query_param, le front ne peut pas paginer l'historique.
    """
    from django.utils import timezone

    from testing.factories import GameFactory

    n = 5
    games = [GameFactory(published_at=timezone.now()) for _ in range(n + 1)]
    for g in games:
        Favorite.objects.create(user=user_alice, game=g)

    api_client.force_authenticate(user_alice)
    response = api_client.get(f"/v1/me/favorites/?page_size={n}")
    assert response.status_code == 200
    body = response.json()
    assert len(body["results"]) == n
    assert body["next"] is not None


@pytest.mark.django_db
def test_favorites_page_size_above_max_is_clamped(api_client, user_alice):
    """?page_size au-delà de max_page_size (200) est plafonné sans erreur."""
    from django.utils import timezone

    from testing.factories import GameFactory

    for _ in range(3):
        Favorite.objects.create(user=user_alice, game=GameFactory(published_at=timezone.now()))

    api_client.force_authenticate(user_alice)
    response = api_client.get("/v1/me/favorites/?page_size=99999")
    assert response.status_code == 200
    # 3 favoris < max réel 200 → tous retournés, pas d'erreur.
    assert len(response.json()["results"]) == 3


@pytest.mark.django_db
def test_favorites_default_page_size_is_100(api_client, user_alice):
    """Sans ?page_size, le défaut (100) s'applique.

    50 favoris < 100 → une seule page, next == null.
    """
    from django.utils import timezone

    from testing.factories import GameFactory

    count = 50
    for _ in range(count):
        Favorite.objects.create(user=user_alice, game=GameFactory(published_at=timezone.now()))

    api_client.force_authenticate(user_alice)
    response = api_client.get("/v1/me/favorites/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == count
    assert len(body["results"]) == count
    assert body["next"] is None
