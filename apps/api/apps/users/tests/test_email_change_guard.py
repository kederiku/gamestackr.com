"""Tests du garde-fou sur le changement d'email (PATCH /v1/me/).

Invariants :
- Changer l'email exige current_password (absent → 400, mauvais → 400).
- Changer first_name/last_name seul n'exige pas de mot de passe.
- Changer l'email pour une adresse déjà prise → 400.
- Changer l'email avec le bon mot de passe → 200 + email mis à jour.
- L'email est insensible à la casse pour le test d'unicité.
"""

import pytest
from django.contrib.auth import get_user_model

User = get_user_model()


# ─── Modification sans email (first_name / last_name) ───────────────────────


@pytest.mark.django_db
def test_patch_first_name_does_not_require_password(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch("/v1/me/", {"first_name": "Alice"}, format="json")
    assert response.status_code == 200
    user_alice.refresh_from_db()
    assert user_alice.first_name == "Alice"


@pytest.mark.django_db
def test_patch_last_name_does_not_require_password(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch("/v1/me/", {"last_name": "Smith"}, format="json")
    assert response.status_code == 200
    user_alice.refresh_from_db()
    assert user_alice.last_name == "Smith"


# ─── Changement d'email sans mot de passe ────────────────────────────────────


@pytest.mark.django_db
def test_patch_email_without_password_returns_400(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch("/v1/me/", {"email": "newalice@example.com"}, format="json")
    assert response.status_code == 400
    assert "current_password" in response.json()


@pytest.mark.django_db
def test_patch_email_with_wrong_password_returns_400(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch(
        "/v1/me/",
        {"email": "newalice@example.com", "current_password": "wrongpassword"},
        format="json",
    )
    assert response.status_code == 400
    assert "current_password" in response.json()


# ─── Changement d'email avec bon mot de passe ────────────────────────────────


@pytest.mark.django_db
def test_patch_email_with_correct_password_succeeds(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch(
        "/v1/me/",
        {"email": "newalice@example.com", "current_password": "pw"},
        format="json",
    )
    assert response.status_code == 200
    user_alice.refresh_from_db()
    assert user_alice.email == "newalice@example.com"


@pytest.mark.django_db
def test_patch_same_email_does_not_require_password(api_client, user_alice):
    """Soumettre le même email que l'actuel ne constitue pas un changement → pas de mdp."""
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch("/v1/me/", {"email": "alice@example.com"}, format="json")
    # Pas de changement réel d'email → pas d'exigence de mot de passe.
    assert response.status_code == 200


# ─── Unicité d'email ─────────────────────────────────────────────────────────


@pytest.mark.django_db
def test_patch_email_to_existing_email_returns_400(api_client, user_alice, user_bob):
    """Impossible de prendre l'email d'un autre utilisateur."""
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch(
        "/v1/me/",
        {"email": "bob@example.com", "current_password": "pw"},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_patch_email_case_insensitive_conflict_returns_400(api_client, user_alice, user_bob):
    """L'unicité de l'email est insensible à la casse."""
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch(
        "/v1/me/",
        {"email": "BOB@example.com", "current_password": "pw"},
        format="json",
    )
    assert response.status_code == 400


# ─── Authentification requise ────────────────────────────────────────────────


@pytest.mark.django_db
def test_patch_me_unauthenticated_returns_401(api_client):
    response = api_client.patch("/v1/me/", {"first_name": "Anon"}, format="json")
    assert response.status_code == 401
