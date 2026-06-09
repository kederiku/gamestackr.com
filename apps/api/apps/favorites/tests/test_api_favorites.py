"""Tests de l'API favoris (`/v1/me/favorites/`) — toggle, list, destroy, clear, bulk.

Favoris unifiés jeux + playlists, scopés à l'utilisateur courant. Auth via
`force_authenticate` (cf. watch_history).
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
    assert not Favorite.objects.filter(user=user_alice, game=game).exists()


@pytest.mark.django_db
def test_toggle_playlist_creates(api_client, user_alice, playlist):
    api_client.force_authenticate(user_alice)
    r = api_client.post(
        "/v1/me/favorites/toggle/", {"type": "playlist", "id": playlist.id}, format="json"
    )
    assert r.status_code == 201
    assert r.json()["favorited"] is True
    assert Favorite.objects.filter(user=user_alice, playlist=playlist).exists()


@pytest.mark.django_db
def test_toggle_draft_game_404(api_client, user_alice, draft_game):
    api_client.force_authenticate(user_alice)
    r = api_client.post(
        "/v1/me/favorites/toggle/", {"type": "game", "id": draft_game.id}, format="json"
    )
    assert r.status_code == 404


@pytest.mark.django_db
def test_toggle_hidden_playlist_404(api_client, user_alice, hidden_playlist):
    api_client.force_authenticate(user_alice)
    r = api_client.post(
        "/v1/me/favorites/toggle/", {"type": "playlist", "id": hidden_playlist.id}, format="json"
    )
    assert r.status_code == 404


@pytest.mark.django_db
def test_toggle_unknown_target_404(api_client, user_alice):
    api_client.force_authenticate(user_alice)
    r = api_client.post("/v1/me/favorites/toggle/", {"type": "game", "id": 99999}, format="json")
    assert r.status_code == 404


@pytest.mark.django_db
def test_toggle_requires_auth(api_client, game):
    r = api_client.post("/v1/me/favorites/toggle/", {"type": "game", "id": game.id}, format="json")
    assert r.status_code in (401, 403)


# ─── list ───────────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_list_returns_favorites_with_type_and_target(api_client, user_alice, game, playlist):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, playlist=playlist)
    api_client.force_authenticate(user_alice)

    body = api_client.get("/v1/me/favorites/").json()
    assert body["count"] == 2
    by_type = {f["type"]: f for f in body["results"]}
    assert set(by_type) == {"game", "playlist"}
    assert by_type["game"]["game"]["name"] == "The Witcher 3"
    assert by_type["game"]["playlist"] is None
    assert by_type["playlist"]["playlist"]["first_video_youtube_id"] == "vid000abc01"


@pytest.mark.django_db
def test_list_filter_by_type(api_client, user_alice, game, playlist):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, playlist=playlist)
    api_client.force_authenticate(user_alice)

    games = api_client.get("/v1/me/favorites/?type=game").json()
    assert {f["type"] for f in games["results"]} == {"game"}
    playlists = api_client.get("/v1/me/favorites/?type=playlist").json()
    assert {f["type"] for f in playlists["results"]} == {"playlist"}


@pytest.mark.django_db
def test_list_scoped_to_user(api_client, user_alice, user_bob, game):
    Favorite.objects.create(user=user_bob, game=game)
    api_client.force_authenticate(user_alice)
    assert api_client.get("/v1/me/favorites/").json()["count"] == 0


# ─── destroy / clear ──────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_destroy_by_pk(api_client, user_alice, game):
    fav = Favorite.objects.create(user=user_alice, game=game)
    api_client.force_authenticate(user_alice)
    assert api_client.delete(f"/v1/me/favorites/{fav.id}/").status_code == 204
    assert not Favorite.objects.filter(pk=fav.id).exists()


@pytest.mark.django_db
def test_cannot_destroy_other_users_favorite(api_client, user_alice, user_bob, game):
    fav = Favorite.objects.create(user=user_bob, game=game)
    api_client.force_authenticate(user_alice)
    assert api_client.delete(f"/v1/me/favorites/{fav.id}/").status_code == 404
    assert Favorite.objects.filter(pk=fav.id).exists()


@pytest.mark.django_db
def test_clear_all_and_by_type(api_client, user_alice, game, playlist):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, playlist=playlist)
    api_client.force_authenticate(user_alice)

    # Purge ciblée : seulement les jeux.
    assert api_client.delete("/v1/me/favorites/clear/?type=game").status_code == 204
    assert Favorite.objects.filter(user=user_alice).count() == 1
    assert Favorite.objects.filter(user=user_alice, playlist=playlist).exists()

    # Purge totale.
    assert api_client.delete("/v1/me/favorites/clear/").status_code == 204
    assert Favorite.objects.filter(user=user_alice).count() == 0


# ─── bulk (migration localStorage) ──────────────────────────────────────────────
@pytest.mark.django_db
def test_bulk_creates_skips_invalid_and_is_idempotent(
    api_client, user_alice, game, playlist, draft_game
):
    api_client.force_authenticate(user_alice)
    payload = [
        {"type": "game", "id": game.id},
        {"type": "playlist", "id": playlist.id},
        {"type": "game", "id": draft_game.id},  # dépublié → ignoré
        {"type": "game", "id": 99999},  # inexistant → ignoré
    ]
    r = api_client.post("/v1/me/favorites/bulk/", payload, format="json")
    assert r.status_code == 200
    assert len(r.json()) == 2  # seuls les 2 valides
    assert Favorite.objects.filter(user=user_alice).count() == 2

    # Idempotent : re-bulk ne duplique pas.
    r2 = api_client.post("/v1/me/favorites/bulk/", payload, format="json")
    assert r2.status_code == 200
    assert Favorite.objects.filter(user=user_alice).count() == 2


# ─── contraintes modèle ─────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_unique_per_target(api_client, user_alice, game):
    Favorite.objects.create(user=user_alice, game=game)
    with pytest.raises(IntegrityError):
        Favorite.objects.create(user=user_alice, game=game)


@pytest.mark.django_db
def test_check_constraint_rejects_both_targets(user_alice, game, playlist):
    with pytest.raises(IntegrityError):
        Favorite.objects.create(user=user_alice, game=game, playlist=playlist)


@pytest.mark.django_db
def test_check_constraint_rejects_no_target(user_alice):
    with pytest.raises(IntegrityError):
        Favorite.objects.create(user=user_alice)


# ─── RGPD ────────────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_rgpd_export_includes_favorites(api_client, user_alice, game, playlist):
    Favorite.objects.create(user=user_alice, game=game)
    Favorite.objects.create(user=user_alice, playlist=playlist)
    api_client.force_authenticate(user_alice)

    data = api_client.get("/v1/me/export/").json()
    assert "favorites" in data
    types = {f["type"] for f in data["favorites"]}
    assert types == {"game", "playlist"}
