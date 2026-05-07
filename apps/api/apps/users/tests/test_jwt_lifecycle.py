"""Tests du cycle de vie JWT : rotation refresh, blacklist, expiry, logout.

Couvre les scénarios manquants vs `test_web_auth.py` (qui se concentre sur les
cookies + happy path login/logout) :
- Refresh rotation : un nouveau refresh est émis et l'ancien blacklisté.
- Blacklist after rotation : le refresh consommé n'est plus utilisable.
- Logout invalide effectivement le refresh (pas seulement les cookies).
- Refresh expiré → 401.
- Endpoint Bearer mode (`/v1/auth/token/refresh/`) blacklist correctement.

On utilise `RefreshToken` directement (au lieu de freezegun ou time mocking) :
SimpleJWT expose `set_exp(lifetime=timedelta(...))` qui permet de forger un
token déjà expiré.
"""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from users.auth.cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(
        username="bob", email="bob@example.com", password="testpass123"
    )


def _login_web(client: APIClient) -> str:
    """Login via cookies, retourne la valeur du refresh cookie."""
    response = client.post(
        "/v1/auth/web/login/",
        {"username": "bob", "password": "testpass123"},
        format="json",
    )
    assert response.status_code == 200
    return response.cookies[REFRESH_COOKIE_NAME].value


# ---------- Refresh rotation ----------


def test_web_refresh_emits_new_refresh_token(api_client, user):
    """ROTATE_REFRESH_TOKENS=True → le refresh est régénéré à chaque appel."""
    initial_refresh = _login_web(api_client)

    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 200

    new_refresh = response.cookies[REFRESH_COOKIE_NAME].value
    assert new_refresh != initial_refresh, "Le refresh doit être rotaté"


def test_web_refresh_blacklists_previous_refresh(api_client, user):
    """BLACKLIST_AFTER_ROTATION=True → l'ancien refresh devient invalide."""
    initial_refresh = _login_web(api_client)

    # Premier refresh : OK, génère un nouveau token et blackliste l'ancien.
    response_first = api_client.post("/v1/auth/web/refresh/")
    assert response_first.status_code == 200

    # On efface manuellement les cookies posés par la response précédente
    # (sinon api_client garde le nouveau refresh, pas l'ancien) puis on
    # re-pose l'ancien refresh pour vérifier qu'il est rejeté.
    api_client.cookies.clear()
    api_client.cookies[REFRESH_COOKIE_NAME] = initial_refresh

    response_replay = api_client.post("/v1/auth/web/refresh/")
    assert response_replay.status_code == 401, (
        "L'ancien refresh doit être blacklisté après rotation"
    )


# ---------- Logout effective blacklist ----------


def test_web_logout_blacklists_refresh_token(api_client, user):
    """Après logout, le refresh est blacklisté (pas seulement les cookies clear)."""
    refresh_value = _login_web(api_client)

    response = api_client.post("/v1/auth/web/logout/")
    assert response.status_code == 204

    # On force le refresh value à nouveau pour tenter de le réutiliser.
    api_client.cookies.clear()
    api_client.cookies[REFRESH_COOKIE_NAME] = refresh_value
    response_replay = api_client.post("/v1/auth/web/refresh/")
    assert response_replay.status_code == 401, (
        "Refresh blacklisté au logout doit être rejeté"
    )


# ---------- Refresh expiry ----------


def test_expired_refresh_token_returns_401(api_client, user):
    """Un refresh dont l'exp est dans le passé doit échouer le refresh endpoint."""
    refresh = RefreshToken.for_user(user)
    # Force l'expiration : lifetime négatif → exp dans le passé.
    refresh.set_exp(lifetime=timedelta(seconds=-1))

    api_client.cookies[REFRESH_COOKIE_NAME] = str(refresh)
    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 401


# ---------- Bearer mode (mobile) ----------


def test_bearer_refresh_endpoint_rotates_and_blacklists(api_client, user):
    """`/v1/auth/token/refresh/` (mobile) doit aussi rotater + blacklist."""
    # Token initial via /v1/auth/token/
    response_login = api_client.post(
        "/v1/auth/token/",
        {"username": "bob", "password": "testpass123"},
        format="json",
    )
    assert response_login.status_code == 200
    initial_refresh = response_login.json()["refresh"]

    # Refresh une première fois.
    response_first = api_client.post(
        "/v1/auth/token/refresh/",
        {"refresh": initial_refresh},
        format="json",
    )
    assert response_first.status_code == 200
    new_refresh = response_first.json().get("refresh")
    assert new_refresh and new_refresh != initial_refresh

    # Réutiliser l'ancien doit être rejeté.
    response_replay = api_client.post(
        "/v1/auth/token/refresh/",
        {"refresh": initial_refresh},
        format="json",
    )
    assert response_replay.status_code == 401


# ---------- Garbage / corrupted tokens ----------


def test_corrupted_refresh_cookie_returns_401(api_client, user):
    api_client.cookies[REFRESH_COOKIE_NAME] = "not-a-valid-jwt"
    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 401


def test_logout_with_invalid_refresh_still_clears_cookies(api_client, user):
    """Logout best-effort : même si le token est cassé, les cookies sont effacés."""
    # On simule un user authenticated via cookie access valide mais refresh
    # corrompu (cas de cookie corrompu côté client mais access encore actif).
    _login_web(api_client)
    api_client.cookies[REFRESH_COOKIE_NAME] = "garbage"
    response = api_client.post("/v1/auth/web/logout/")
    assert response.status_code == 204
    assert response.cookies[ACCESS_COOKIE_NAME]["max-age"] == 0
    assert response.cookies[REFRESH_COOKIE_NAME]["max-age"] == 0
