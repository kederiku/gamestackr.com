"""Tests des endpoints de vérification de compte par code.

Endpoints couverts :
- POST /v1/auth/verify-email/request/  → envoie un code
- POST /v1/auth/verify-email/confirm/  → active le compte avec le code
"""

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from users.auth.codes import issue_code
from users.models import EmailCode

User = get_user_model()


@pytest.fixture
def inactive_user(db):
    """Utilisateur inactif (non encore vérifié)."""
    return User.objects.create_user(
        username="carol", email="carol@example.com", password="Str0ngP@ss!", is_active=False
    )


# ─── /v1/auth/verify-email/request/ ────────────────────────────────────────


@pytest.mark.django_db
def test_verify_email_request_returns_200_for_inactive_account(api_client, inactive_user):
    response = api_client.post(
        "/v1/auth/verify-email/request/", {"email": "carol@example.com"}, format="json"
    )
    assert response.status_code == 200


@pytest.mark.django_db
def test_verify_email_request_sends_email_to_inactive_user(api_client, inactive_user):
    api_client.post("/v1/auth/verify-email/request/", {"email": "carol@example.com"}, format="json")
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["carol@example.com"]


@pytest.mark.django_db
def test_verify_email_request_anti_enumeration_unknown_email(api_client):
    """Réponse 200 même si l'email est inconnu — pas d'oracle sur l'existence du compte."""
    response = api_client.post(
        "/v1/auth/verify-email/request/", {"email": "ghost@example.com"}, format="json"
    )
    assert response.status_code == 200
    assert len(mail.outbox) == 0


@pytest.mark.django_db
def test_verify_email_request_anti_enumeration_active_user(api_client, user_alice):
    """Un compte déjà actif renvoie 200 mais n'envoie pas d'e-mail."""
    # user_alice est actif par défaut dans le conftest racine.
    response = api_client.post(
        "/v1/auth/verify-email/request/", {"email": "alice@example.com"}, format="json"
    )
    assert response.status_code == 200
    assert len(mail.outbox) == 0


@pytest.mark.django_db
def test_verify_email_request_response_body_identical_for_unknown_and_known(
    api_client, inactive_user
):
    """Les corps de réponse doivent être identiques (anti-énumération)."""
    resp_known = api_client.post(
        "/v1/auth/verify-email/request/", {"email": "carol@example.com"}, format="json"
    )
    resp_unknown = api_client.post(
        "/v1/auth/verify-email/request/", {"email": "nobody@example.com"}, format="json"
    )
    assert resp_known.json() == resp_unknown.json()


# ─── /v1/auth/verify-email/confirm/ ────────────────────────────────────────


@pytest.mark.django_db
def test_verify_email_confirm_activates_account(api_client, inactive_user):
    code = issue_code(inactive_user, EmailCode.Purpose.VERIFY_EMAIL)
    response = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": code},
        format="json",
    )
    assert response.status_code == 200
    inactive_user.refresh_from_db()
    assert inactive_user.is_active is True


@pytest.mark.django_db
def test_verify_email_confirm_allows_login_after_activation(api_client, inactive_user):
    code = issue_code(inactive_user, EmailCode.Purpose.VERIFY_EMAIL)
    api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": code},
        format="json",
    )
    login = api_client.post(
        "/v1/auth/web/login/",
        {"username": "carol", "password": "Str0ngP@ss!"},
        format="json",
    )
    assert login.status_code == 200


@pytest.mark.django_db
def test_verify_email_confirm_wrong_code_returns_400(api_client, inactive_user):
    _code = issue_code(inactive_user, EmailCode.Purpose.VERIFY_EMAIL)
    response = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": "000000"},
        format="json",
    )
    assert response.status_code == 400
    inactive_user.refresh_from_db()
    assert inactive_user.is_active is False


@pytest.mark.django_db
def test_verify_email_confirm_expired_code_returns_400(api_client, inactive_user):
    from datetime import timedelta

    from django.utils import timezone

    _code = issue_code(inactive_user, EmailCode.Purpose.VERIFY_EMAIL)
    EmailCode.objects.filter(user=inactive_user, purpose=EmailCode.Purpose.VERIFY_EMAIL).update(
        expires_at=timezone.now() - timedelta(seconds=1)
    )

    response = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": "123456"},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_verify_email_confirm_exhausted_code_returns_400(api_client, inactive_user):
    from django.conf import settings

    code = issue_code(inactive_user, EmailCode.Purpose.VERIFY_EMAIL)
    # Épuise les essais.
    for _ in range(settings.EMAIL_CODE_MAX_ATTEMPTS):
        api_client.post(
            "/v1/auth/verify-email/confirm/",
            {"email": "carol@example.com", "code": "000000"},
            format="json",
        )
    # Bon code, mais plafond dépassé.
    response = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": code},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_verify_email_confirm_error_responses_are_identical(api_client, inactive_user):
    """Les réponses d'erreur pour code faux / email inconnu / compte actif sont identiques."""
    _code = issue_code(inactive_user, EmailCode.Purpose.VERIFY_EMAIL)

    resp_wrong_code = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": "000000"},
        format="json",
    )
    resp_unknown_email = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "nobody@example.com", "code": "000000"},
        format="json",
    )
    resp_active_user = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "alice@example.com", "code": "000000"},
        format="json",
    )
    assert resp_wrong_code.status_code == 400
    assert resp_unknown_email.status_code == 400
    assert resp_active_user.status_code == 400
    # Corps identique (anti-oracle).
    assert resp_wrong_code.json() == resp_unknown_email.json() == resp_active_user.json()


@pytest.mark.django_db
def test_register_sends_verify_email_code(api_client):
    """L'inscription doit envoyer un code de vérification (pas un lien)."""
    api_client.post(
        "/v1/auth/register/",
        {
            "username": "newuser",
            "email": "new@example.com",
            "password": "Str0ngP@ss!",
            "accept_terms": True,
        },
        format="json",
    )
    assert len(mail.outbox) == 1
    # Code = séquence numérique dans le corps (pas un token signé)
    body = mail.outbox[0].body
    # Le sujet doit mentionner la vérification (pas le reset).
    assert "vérification" in mail.outbox[0].subject.lower() or "code" in body.lower()


@pytest.mark.django_db
def test_verify_email_confirm_code_is_single_use(api_client, inactive_user):
    """Un code valide consommé une fois ne peut pas activer une deuxième fois."""
    code = issue_code(inactive_user, EmailCode.Purpose.VERIFY_EMAIL)
    # Première confirmation : succès.
    r1 = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": code},
        format="json",
    )
    assert r1.status_code == 200
    # Deuxième tentative avec le même code : rejet.
    r2 = api_client.post(
        "/v1/auth/verify-email/confirm/",
        {"email": "carol@example.com", "code": code},
        format="json",
    )
    assert r2.status_code == 400
