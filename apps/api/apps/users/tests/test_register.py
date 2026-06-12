"""Tests de l'inscription publique — `POST /v1/auth/register/`."""

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
from users.auth.email_verification import generate_email_verification_token
from users.auth.views import RegisterView
from users.consent import DOCUMENT_PRIVACY, DOCUMENT_TERMS
from users.models import TermsAcceptance

User = get_user_model()

VALID_PAYLOAD = {
    "username": "newuser",
    "email": "new@example.com",
    "password": "Str0ngPassw0rd!",
    "accept_terms": True,
}


@pytest.mark.django_db
def test_register_creates_standard_user(api_client):
    response = api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    # 200 + message générique (anti-énumération) — plus de 201 + objet User.
    assert response.status_code == 200
    assert "detail" in response.json()
    user = User.objects.get(username="newuser")
    # Rôle `user` par défaut — jamais staff/superuser.
    assert user.is_staff is False
    assert user.is_superuser is False
    # Inactif tant que l'e-mail n'est pas vérifié (double opt-in).
    assert user.is_active is False


@pytest.mark.django_db
def test_register_records_consent_with_ip(api_client):
    api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    user = User.objects.get(username="newuser")
    docs = set(TermsAcceptance.objects.filter(user=user).values_list("document_type", flat=True))
    assert docs == {DOCUMENT_TERMS, DOCUMENT_PRIVACY}
    assert TermsAcceptance.objects.filter(user=user).first().ip_address is not None


@pytest.mark.django_db
def test_register_ignores_privilege_escalation(api_client):
    payload = {**VALID_PAYLOAD, "is_staff": True, "is_superuser": True}
    api_client.post("/v1/auth/register/", payload, format="json")
    user = User.objects.get(username="newuser")
    assert user.is_staff is False
    assert user.is_superuser is False


@pytest.mark.django_db
def test_register_rejects_missing_consent(api_client):
    payload = {**VALID_PAYLOAD, "accept_terms": False}
    response = api_client.post("/v1/auth/register/", payload, format="json")
    assert response.status_code == 400
    assert not User.objects.filter(username="newuser").exists()


@pytest.mark.django_db
def test_register_rejects_weak_password(api_client):
    payload = {**VALID_PAYLOAD, "password": "12345"}
    response = api_client.post("/v1/auth/register/", payload, format="json")
    assert response.status_code == 400
    assert not User.objects.filter(username="newuser").exists()


@pytest.mark.django_db
def test_register_rejects_duplicate_username(api_client, user_alice):
    payload = {**VALID_PAYLOAD, "username": "alice"}
    response = api_client.post("/v1/auth/register/", payload, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_register_duplicate_email_is_indistinguishable(api_client, user_alice):
    """E-mail déjà inscrit → MÊME réponse que le cas nominal (anti-énumération).

    On ne doit jamais pouvoir découvrir qu'une adresse est déjà inscrite : la
    réponse (status + corps) est identique à une inscription réussie, et aucun
    second compte n'est créé.
    """
    fresh = api_client.post(
        "/v1/auth/register/",
        {**VALID_PAYLOAD, "username": "freshuser", "email": "fresh@example.com"},
        format="json",
    )
    # `user_alice` est actif → casse-insensible, username différent.
    dup = api_client.post(
        "/v1/auth/register/",
        {**VALID_PAYLOAD, "username": "intruder", "email": "ALICE@example.com"},
        format="json",
    )
    assert dup.status_code == fresh.status_code == 200
    assert dup.json() == fresh.json()  # corps strictement identique
    # Aucun compte créé pour le username de la tentative sur e-mail existant.
    assert not User.objects.filter(username="intruder").exists()


@pytest.mark.django_db
def test_register_duplicate_email_active_account_sends_notice(api_client, user_alice):
    # alice est active (vérifiée) → notification « tentative d'inscription »
    # envoyée au titulaire (sécurité + parité de timing), AUCUN doublon, AUCUN
    # code de vérification (le compte est déjà actif).
    response = api_client.post(
        "/v1/auth/register/",
        {**VALID_PAYLOAD, "username": "intruder", "email": "alice@example.com"},
        format="json",
    )
    assert response.status_code == 200
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["alice@example.com"]
    # Notification, pas un code à 6 chiffres.
    import re

    assert re.search(r"\b\d{6}\b", mail.outbox[0].body) is None
    assert "existe déjà" in mail.outbox[0].body
    assert User.objects.filter(email__iexact="alice@example.com").count() == 1
    assert not User.objects.filter(username="intruder").exists()


@pytest.mark.django_db
def test_register_duplicate_email_always_sends_one_email(api_client, user_alice):
    """Parité de timing : nominal, doublon-actif et doublon-inactif envoient
    chacun EXACTEMENT un e-mail (pas de branche « silencieuse » distinguable)."""
    # Nominal (nouvel e-mail).
    api_client.post(
        "/v1/auth/register/",
        {**VALID_PAYLOAD, "username": "u1", "email": "u1@example.com"},
        format="json",
    )
    assert len(mail.outbox) == 1
    # Doublon actif (alice).
    mail.outbox.clear()
    api_client.post(
        "/v1/auth/register/",
        {**VALID_PAYLOAD, "username": "u2", "email": "alice@example.com"},
        format="json",
    )
    assert len(mail.outbox) == 1
    # Doublon inactif (u1, créé inactif ci-dessus).
    mail.outbox.clear()
    api_client.post(
        "/v1/auth/register/",
        {**VALID_PAYLOAD, "username": "u3", "email": "u1@example.com"},
        format="json",
    )
    assert len(mail.outbox) == 1


@pytest.mark.django_db
def test_register_duplicate_email_inactive_account_resends_code(api_client):
    # 1) inscription initiale → compte inactif + 1 e-mail (code).
    api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    assert User.objects.filter(email__iexact="new@example.com").count() == 1
    mail.outbox.clear()
    # 2) ré-inscription même e-mail (username différent) → réponse générique,
    #    AUCUN second compte, mais un code renvoyé au compte inactif existant.
    response = api_client.post(
        "/v1/auth/register/",
        {**VALID_PAYLOAD, "username": "other", "email": "NEW@example.com"},
        format="json",
    )
    assert response.status_code == 200
    assert User.objects.filter(email__iexact="new@example.com").count() == 1
    assert not User.objects.filter(username="other").exists()
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["new@example.com"]


@pytest.mark.django_db
def test_register_sends_verification_email(api_client):
    api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["new@example.com"]
    # La branche auth-improvements a remplacé l'e-mail par lien par un code à
    # 6 chiffres (cf. users/auth/codes.py + send_verification_code_email).
    # On vérifie que l'e-mail contient un code numérique à 6 chiffres.
    import re

    body = mail.outbox[0].body
    assert re.search(r"\b\d{6}\b", body), f"Aucun code à 6 chiffres dans le corps : {body!r}"


@pytest.mark.django_db
def test_unverified_user_cannot_login(api_client):
    """Tant que l'e-mail n'est pas vérifié, le compte est inactif → login refusé."""
    api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    web = api_client.post(
        "/v1/auth/web/login/",
        {"username": "newuser", "password": "Str0ngPassw0rd!"},
        format="json",
    )
    assert web.status_code == 401
    token = api_client.post(
        "/v1/auth/token/",
        {"username": "newuser", "password": "Str0ngPassw0rd!"},
        format="json",
    )
    assert token.status_code in (401, 403)


@pytest.mark.django_db
def test_verify_email_activates_then_login_works(api_client):
    api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    user = User.objects.get(username="newuser")
    token = generate_email_verification_token(user)

    verify = api_client.post("/v1/auth/verify-email/", {"token": token}, format="json")
    assert verify.status_code == 200
    user.refresh_from_db()
    assert user.is_active is True

    web = api_client.post(
        "/v1/auth/web/login/",
        {"username": "newuser", "password": "Str0ngPassw0rd!"},
        format="json",
    )
    assert web.status_code == 200


@pytest.mark.django_db
def test_verify_email_invalid_token_returns_400(api_client):
    response = api_client.post("/v1/auth/verify-email/", {"token": "garbage"}, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_resend_verification_always_returns_200(api_client):
    # Compte inexistant → 200 quand même (anti-énumération), pas d'e-mail.
    resp = api_client.post(
        "/v1/auth/resend-verification/", {"email": "ghost@example.com"}, format="json"
    )
    assert resp.status_code == 200
    assert len(mail.outbox) == 0

    # Compte inactif existant → 200 + e-mail renvoyé.
    api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    mail.outbox.clear()
    resp = api_client.post(
        "/v1/auth/resend-verification/", {"email": "new@example.com"}, format="json"
    )
    assert resp.status_code == 200
    assert len(mail.outbox) == 1


# ---------- Throttle ----------


@pytest.fixture
def _force_register_throttle():
    original_classes = RegisterView.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    RegisterView.throttle_classes = [ScopedRateThrottle]
    SimpleRateThrottle.THROTTLE_RATES = {"register": "3/min"}
    cache.clear()
    yield
    RegisterView.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates
    cache.clear()


@pytest.mark.django_db
def test_register_is_throttled(api_client, _force_register_throttle):
    statuses = []
    for i in range(4):
        payload = {**VALID_PAYLOAD, "username": f"user{i}", "email": f"user{i}@example.com"}
        statuses.append(api_client.post("/v1/auth/register/", payload, format="json").status_code)
    # 3 passent (200), la 4ᵉ est bloquée.
    assert statuses[:3] == [200, 200, 200]
    assert statuses[3] == 429
