"""Tests de l'inscription publique — `POST /v1/auth/register/`."""

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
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
    assert response.status_code == 201
    user = User.objects.get(username="newuser")
    # Rôle `user` par défaut — jamais staff/superuser.
    assert user.is_staff is False
    assert user.is_superuser is False
    assert user.is_active is True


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
def test_register_rejects_duplicate_email_case_insensitive(api_client, user_alice):
    payload = {**VALID_PAYLOAD, "email": "ALICE@example.com"}
    response = api_client.post("/v1/auth/register/", payload, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_registered_user_can_login(api_client):
    """Auto-login : les identifiants créés fonctionnent sur les endpoints d'auth."""
    api_client.post("/v1/auth/register/", VALID_PAYLOAD, format="json")
    web = api_client.post(
        "/v1/auth/web/login/",
        {"username": "newuser", "password": "Str0ngPassw0rd!"},
        format="json",
    )
    assert web.status_code == 200
    token = api_client.post(
        "/v1/auth/token/",
        {"username": "newuser", "password": "Str0ngPassw0rd!"},
        format="json",
    )
    assert token.status_code == 200
    assert "access" in token.json()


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
    # 3 passent (201), la 4ᵉ est bloquée.
    assert statuses[:3] == [201, 201, 201]
    assert statuses[3] == 429
