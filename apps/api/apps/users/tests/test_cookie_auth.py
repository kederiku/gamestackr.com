"""Tests de `JWTCookieAuthentication`.

Un cookie access invalide/expiré est envoyé PASSIVEMENT par le navigateur
(httpOnly → le front ne peut pas l'effacer). Il ne doit donc jamais bloquer un
endpoint public (AllowAny) en 401, tout en gardant les endpoints protégés
verrouillés.
"""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken
from users.auth.cookie_auth import ACCESS_COOKIE_NAME

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="bob", email="bob@example.com", password="testpass123")


def _expired_access(user) -> str:
    token = AccessToken.for_user(user)
    token.set_exp(lifetime=timedelta(seconds=-1))
    return str(token)


def test_public_endpoint_ok_with_expired_access_cookie(api_client, user):
    # Régression BUG-H1 : un cookie access expiré ne doit PAS faire échouer un
    # endpoint public en 401 (sinon le catalogue casse pour un visiteur dont la
    # session a expiré et dont le navigateur rejoue le cookie httpOnly).
    api_client.cookies[ACCESS_COOKIE_NAME] = _expired_access(user)
    assert api_client.get("/v1/genres/").status_code == 200


def test_public_endpoint_ok_with_garbage_access_cookie(api_client, user):
    api_client.cookies[ACCESS_COOKIE_NAME] = "not-a-jwt"
    assert api_client.get("/v1/genres/").status_code == 200


def test_protected_endpoint_still_401_with_invalid_access_cookie(api_client, user):
    # Le repli anonyme ne doit PAS contourner IsAuthenticated : sans Bearer
    # valide, un endpoint protégé reste 401.
    api_client.cookies[ACCESS_COOKIE_NAME] = _expired_access(user)
    assert api_client.get("/v1/me/").status_code == 401


def test_valid_bearer_honored_despite_invalid_cookie(api_client, user):
    # Edge case : un cookie access invalide ne doit pas masquer un Bearer valide
    # (le repli délègue à JWTAuthentication standard, qui lit le header).
    api_client.cookies[ACCESS_COOKIE_NAME] = "not-a-jwt"
    valid = str(AccessToken.for_user(user))
    response = api_client.get("/v1/me/", HTTP_AUTHORIZATION=f"Bearer {valid}")
    assert response.status_code == 200
