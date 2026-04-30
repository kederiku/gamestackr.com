"""Tests des endpoints d'authentification web par cookies httpOnly."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from users.auth.cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(
        username="alice", email="alice@example.com", password="testpass123"
    )


# ---------- /api/auth/web/login/ ----------


def test_web_login_sets_http_only_cookies(api_client, user):
    response = api_client.post(
        "/api/auth/web/login/",
        {"username": "alice", "password": "testpass123"},
        format="json",
    )
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "alice"
    assert ACCESS_COOKIE_NAME in response.cookies
    assert REFRESH_COOKIE_NAME in response.cookies
    access_cookie = response.cookies[ACCESS_COOKIE_NAME]
    assert access_cookie["httponly"] is True
    assert access_cookie["samesite"] == "Lax"


def test_web_login_with_bad_credentials_returns_401(api_client, user):
    response = api_client.post(
        "/api/auth/web/login/",
        {"username": "alice", "password": "wrong"},
        format="json",
    )
    assert response.status_code == 401
    assert ACCESS_COOKIE_NAME not in response.cookies


# ---------- /api/auth/web/logout/ ----------


def test_web_logout_clears_cookies(api_client, user):
    # Login first
    api_client.post(
        "/api/auth/web/login/",
        {"username": "alice", "password": "testpass123"},
        format="json",
    )
    response = api_client.post("/api/auth/web/logout/")
    assert response.status_code == 204
    # Set-Cookie avec Max-Age=0 = suppression
    assert response.cookies[ACCESS_COOKIE_NAME]["max-age"] == 0
    assert response.cookies[REFRESH_COOKIE_NAME]["max-age"] == 0


def test_web_logout_unauthenticated_returns_401(api_client):
    response = api_client.post("/api/auth/web/logout/")
    assert response.status_code == 401


# ---------- /api/auth/web/refresh/ ----------


def test_web_refresh_with_valid_cookie_renews_access(api_client, user):
    api_client.post(
        "/api/auth/web/login/",
        {"username": "alice", "password": "testpass123"},
        format="json",
    )
    response = api_client.post("/api/auth/web/refresh/")
    assert response.status_code == 200
    new_access = response.cookies[ACCESS_COOKIE_NAME].value
    assert new_access  # Présent
    # Note : selon implémentation, peut être identique si généré dans la même seconde


def test_web_refresh_without_cookie_returns_401(api_client):
    response = api_client.post("/api/auth/web/refresh/")
    assert response.status_code == 401


# ---------- Cookie auth class ----------


def test_protected_endpoint_works_with_cookie_auth(api_client, user):
    """Vérifie que JWTCookieAuthentication permet d'appeler /api/me/ avec le cookie."""
    api_client.post(
        "/api/auth/web/login/",
        {"username": "alice", "password": "testpass123"},
        format="json",
    )
    response = api_client.get("/api/me/")
    assert response.status_code == 200
    assert response.json()["username"] == "alice"


def test_protected_endpoint_works_with_bearer_header(api_client, user):
    """Vérifie que l'auth Bearer (mobile) continue de fonctionner."""
    token_response = api_client.post(
        "/api/auth/token/",
        {"username": "alice", "password": "testpass123"},
        format="json",
    )
    access = token_response.json()["access"]
    response = api_client.get("/api/me/", HTTP_AUTHORIZATION=f"Bearer {access}")
    assert response.status_code == 200
