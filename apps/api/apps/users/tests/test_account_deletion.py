"""Tests de l'effacement de compte — `DELETE /v1/me/` (RGPD art. 17)."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from users.auth.cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME
from watch_history.models import WatchSession

User = get_user_model()


def test_delete_me_unauthenticated_returns_401(api_client):
    assert api_client.delete("/v1/me/", {"password": "pw"}, format="json").status_code == 401


def test_delete_me_hard_deletes_user(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.delete("/v1/me/", {"password": "pw"}, format="json")
    assert response.status_code == 204
    assert not User.objects.filter(pk=user_alice.pk).exists()


def test_delete_me_cascades_watch_sessions(api_client, user_alice, watch_session):
    api_client.force_authenticate(user=user_alice)
    assert WatchSession.objects.filter(user=user_alice).count() == 1
    api_client.delete("/v1/me/", {"password": "pw"}, format="json")
    assert WatchSession.objects.filter(user_id=user_alice.pk).count() == 0


def test_delete_me_wrong_password_keeps_account(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.delete("/v1/me/", {"password": "wrong"}, format="json")
    assert response.status_code == 400
    assert User.objects.filter(pk=user_alice.pk).exists()


def test_delete_me_blacklists_refresh_tokens(api_client, user_alice):
    # `for_user` enregistre un OutstandingToken — c'est ce que la vue blackliste.
    refresh = RefreshToken.for_user(user_alice)
    api_client.force_authenticate(user=user_alice)
    api_client.delete("/v1/me/", {"password": "pw"}, format="json")
    with pytest.raises(TokenError):
        refresh.check_blacklist()


def test_delete_me_web_clears_cookies(api_client, user_alice):
    api_client.post("/v1/auth/web/login/", {"username": "alice", "password": "pw"}, format="json")
    response = api_client.delete("/v1/me/", {"password": "pw"}, format="json")
    assert response.status_code == 204
    assert response.cookies[ACCESS_COOKIE_NAME]["max-age"] == 0
    assert response.cookies[REFRESH_COOKIE_NAME]["max-age"] == 0


def test_delete_me_works_with_bearer(api_client, user_alice):
    token = api_client.post(
        "/v1/auth/token/", {"username": "alice", "password": "pw"}, format="json"
    ).json()["access"]
    response = api_client.delete(
        "/v1/me/", {"password": "pw"}, format="json", HTTP_AUTHORIZATION=f"Bearer {token}"
    )
    assert response.status_code == 204
    assert not User.objects.filter(pk=user_alice.pk).exists()


def test_delete_me_does_not_touch_other_accounts(api_client, user_alice, user_bob):
    api_client.force_authenticate(user=user_alice)
    api_client.delete("/v1/me/", {"password": "pw"}, format="json")
    # L'endpoint est `me`-scopé : aucun paramètre ne permet de viser un autre user.
    assert User.objects.filter(pk=user_bob.pk).exists()
