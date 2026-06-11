"""Tests du changement de mot de passe connecté.

Endpoint : POST /v1/auth/password/change/

Invariants :
- Le mot de passe actuel est requis (mauvais → 400).
- Force du nouveau mot de passe validée (faible → 400).
- Toutes les sessions sont révoquées après le changement.
- Web : les cookies sont ré-émis (l'utilisateur reste connecté dans cet onglet).
- Mobile (Bearer) : pas de cookie ré-émis, le client doit se reconnecter.
"""

import pytest
from django.contrib.auth import get_user_model
from users.auth.cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME
from users.models import UserSecurity

User = get_user_model()


def _web_login(api_client, username="alice", password="pw"):
    resp = api_client.post(
        "/v1/auth/web/login/",
        {"username": username, "password": password},
        format="json",
    )
    assert resp.status_code == 200
    return resp


# ─── Validation du mot de passe actuel ──────────────────────────────────────


@pytest.mark.django_db
def test_password_change_requires_current_password(api_client, user_alice):
    _web_login(api_client)
    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_password_change_rejects_wrong_current_password(api_client, user_alice):
    _web_login(api_client)
    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "wrongpassword", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 400
    assert "current_password" in response.json()


@pytest.mark.django_db
def test_password_change_unauthenticated_returns_401(api_client):
    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "pw", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 401


# ─── Validation du nouveau mot de passe ─────────────────────────────────────


@pytest.mark.django_db
def test_password_change_rejects_weak_new_password(api_client, user_alice):
    _web_login(api_client)
    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "pw", "new_password": "12345"},
        format="json",
    )
    assert response.status_code == 400


# ─── Happy path ──────────────────────────────────────────────────────────────


@pytest.mark.django_db
def test_password_change_succeeds_with_valid_data(api_client, user_alice):
    _web_login(api_client)
    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "pw", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 200
    user_alice.refresh_from_db()
    assert user_alice.check_password("N3wStr0ng!Pass")


@pytest.mark.django_db
def test_password_change_returns_user_in_response(api_client, user_alice):
    _web_login(api_client)
    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "pw", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "alice"


# ─── Révocation des sessions ─────────────────────────────────────────────────


@pytest.mark.django_db
def test_password_change_revokes_all_sessions(api_client, user_alice):
    _web_login(api_client)
    api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "pw", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert UserSecurity.objects.filter(
        user=user_alice, sessions_invalidated_at__isnull=False
    ).exists()


@pytest.mark.django_db
def test_password_change_web_reemits_cookies(api_client, user_alice):
    """Après changement de mdp, les cookies web sont ré-émis (pas de déconnexion côté web)."""
    _web_login(api_client)
    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "pw", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 200
    assert ACCESS_COOKIE_NAME in response.cookies
    assert REFRESH_COOKIE_NAME in response.cookies
    assert response.cookies[ACCESS_COOKIE_NAME].value  # non vide


@pytest.mark.django_db
def test_password_change_bearer_does_not_emit_cookies(api_client, user_alice):
    """Le client mobile (Bearer) ne reçoit pas de cookies."""
    # Login via Bearer (mobile).
    token_resp = api_client.post(
        "/v1/auth/token/",
        {"username": "alice", "password": "pw"},
        format="json",
    )
    access = token_resp.json()["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    response = api_client.post(
        "/v1/auth/password/change/",
        {"current_password": "pw", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 200
    # Pas de cookies posés côté mobile.
    assert ACCESS_COOKIE_NAME not in response.cookies
    assert REFRESH_COOKIE_NAME not in response.cookies


@pytest.mark.django_db
def test_password_change_old_access_token_is_rejected_after_change(api_client, user_alice):
    """Un access token émis avant la révocation doit être refusé sur les endpoints protégés.

    On forge la borne sessions_invalidated_at dans le futur (iat+2s) pour garantir
    que la condition iat < revoked_ts tient même si le token et la révocation
    tombent dans la même seconde (ce qui arrive systématiquement en test).
    """
    from datetime import timedelta

    from django.core.cache import cache
    from django.utils import timezone
    from users.auth.sessions import _CACHE_KEY
    from users.models import UserSecurity

    # Obtenir un access Bearer.
    token_resp = api_client.post(
        "/v1/auth/token/",
        {"username": "alice", "password": "pw"},
        format="json",
    )
    old_access = token_resp.json()["access"]

    # Positionner sessions_invalidated_at dans le futur proche pour être certain
    # que iat (entier seconde) < revoked_ts, même si les deux tombent dans la
    # même seconde (la condition de cookie_auth est strictement inférieur).
    future = timezone.now() + timedelta(seconds=2)
    UserSecurity.objects.update_or_create(
        user=user_alice, defaults={"sessions_invalidated_at": future}
    )
    cache.set(_CACHE_KEY.format(uid=user_alice.pk), future.timestamp(), timeout=1200)

    # L'ancien access (iat dans le passé) doit maintenant être rejeté.
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {old_access}")
    me = api_client.get("/v1/me/")
    assert me.status_code == 401
