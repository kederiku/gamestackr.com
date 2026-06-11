"""Tests du flow reset de mot de passe par code.

Endpoints couverts :
- POST /v1/auth/password/reset/request/  → envoie un code (anti-énumération)
- POST /v1/auth/password/reset/confirm/  → nouveau mdp via le code
"""

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from users.auth.codes import issue_code
from users.auth.cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME
from users.models import EmailCode, UserSecurity

User = get_user_model()


# ─── /v1/auth/password/reset/request/ ──────────────────────────────────────


@pytest.mark.django_db
def test_password_reset_request_returns_200_for_active_user(api_client, user_alice):
    response = api_client.post(
        "/v1/auth/password/reset/request/", {"email": "alice@example.com"}, format="json"
    )
    assert response.status_code == 200


@pytest.mark.django_db
def test_password_reset_request_sends_email(api_client, user_alice):
    api_client.post(
        "/v1/auth/password/reset/request/", {"email": "alice@example.com"}, format="json"
    )
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["alice@example.com"]


@pytest.mark.django_db
def test_password_reset_request_anti_enumeration_unknown_email(api_client):
    response = api_client.post(
        "/v1/auth/password/reset/request/", {"email": "ghost@example.com"}, format="json"
    )
    assert response.status_code == 200
    assert len(mail.outbox) == 0


@pytest.mark.django_db
def test_password_reset_request_does_not_send_for_inactive_account(api_client):
    """Un compte non vérifié ne peut pas faire de reset (il doit d'abord vérifier son email)."""
    inactive = User.objects.create_user(
        username="inactive",
        email="inactive@example.com",
        password="Str0ngP@ss!",
        is_active=False,
    )
    api_client.post(
        "/v1/auth/password/reset/request/",
        {"email": inactive.email},
        format="json",
    )
    # Réponse 200 (anti-énum) mais aucun e-mail envoyé.
    assert len(mail.outbox) == 0


@pytest.mark.django_db
def test_password_reset_request_response_body_identical(api_client, user_alice):
    """Corps de réponse identique que l'email existe ou non."""
    resp_known = api_client.post(
        "/v1/auth/password/reset/request/", {"email": "alice@example.com"}, format="json"
    )
    resp_unknown = api_client.post(
        "/v1/auth/password/reset/request/", {"email": "nobody@example.com"}, format="json"
    )
    assert resp_known.json() == resp_unknown.json()


# ─── /v1/auth/password/reset/confirm/ ──────────────────────────────────────


@pytest.mark.django_db
def test_password_reset_confirm_changes_password(api_client, user_alice):
    code = issue_code(user_alice, EmailCode.Purpose.PASSWORD_RESET)
    response = api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": code, "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 200
    user_alice.refresh_from_db()
    assert user_alice.check_password("N3wStr0ng!Pass")


@pytest.mark.django_db
def test_password_reset_confirm_revokes_all_sessions(api_client, user_alice):
    """Après le reset, les sessions existantes sont révoquées."""
    code = issue_code(user_alice, EmailCode.Purpose.PASSWORD_RESET)
    api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": code, "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert UserSecurity.objects.filter(
        user=user_alice, sessions_invalidated_at__isnull=False
    ).exists()


@pytest.mark.django_db
def test_password_reset_confirm_does_not_emit_tokens(api_client, user_alice):
    """Le reset NE doit PAS ouvrir de session : pas de cookies ni de tokens dans la réponse."""
    code = issue_code(user_alice, EmailCode.Purpose.PASSWORD_RESET)
    response = api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": code, "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 200
    assert ACCESS_COOKIE_NAME not in response.cookies
    assert REFRESH_COOKIE_NAME not in response.cookies
    body = response.json()
    assert "access" not in body
    assert "refresh" not in body


@pytest.mark.django_db
def test_password_reset_confirm_wrong_code_returns_400(api_client, user_alice):
    _code = issue_code(user_alice, EmailCode.Purpose.PASSWORD_RESET)
    response = api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": "000000", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_password_reset_confirm_rejects_weak_password(api_client, user_alice):
    code = issue_code(user_alice, EmailCode.Purpose.PASSWORD_RESET)
    response = api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": code, "new_password": "12345"},
        format="json",
    )
    assert response.status_code == 400
    assert "new_password" in response.json()


@pytest.mark.django_db
def test_password_reset_confirm_unknown_email_returns_400(api_client):
    response = api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "ghost@example.com", "code": "123456", "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_password_reset_confirm_code_is_single_use(api_client, user_alice):
    code = issue_code(user_alice, EmailCode.Purpose.PASSWORD_RESET)
    # Premier reset : OK.
    r1 = api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": code, "new_password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert r1.status_code == 200
    # Deuxième tentative avec le même code : rejeté.
    r2 = api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": code, "new_password": "Oth3rP@ssw0rd"},
        format="json",
    )
    assert r2.status_code == 400


@pytest.mark.django_db
def test_password_reset_does_not_bypass_2fa_on_subsequent_login(api_client, user_alice):
    """Après un reset, si la 2FA est active, le login suivant doit demander le code 2FA."""
    from users.auth.totp_service import generate_device, generate_recovery_codes, verify_totp

    # Active la 2FA pour alice.
    device, secret = generate_device(user_alice)
    import pyotp

    totp = pyotp.TOTP(secret)
    code_totp = totp.now()
    assert verify_totp(device, code_totp)
    device.confirmed = True
    device.save(update_fields=("confirmed",))
    generate_recovery_codes(device)

    # Reset du mot de passe.
    reset_code = issue_code(user_alice, EmailCode.Purpose.PASSWORD_RESET)
    api_client.post(
        "/v1/auth/password/reset/confirm/",
        {"email": "alice@example.com", "code": reset_code, "new_password": "N3wStr0ng!Pass"},
        format="json",
    )

    # Login avec le nouveau mot de passe → doit retourner pending_token, PAS de cookies.
    login = api_client.post(
        "/v1/auth/web/login/",
        {"username": "alice", "password": "N3wStr0ng!Pass"},
        format="json",
    )
    assert login.status_code == 200
    body = login.json()
    assert body.get("two_factor_required") is True
    assert "pending_token" in body
    assert ACCESS_COOKIE_NAME not in login.cookies
