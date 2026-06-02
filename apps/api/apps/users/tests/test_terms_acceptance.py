"""Tests de l'enregistrement du consentement — `POST /v1/me/terms-acceptance/` (art. 7)."""

from users.consent import CURRENT_LEGAL_VERSIONS, DOCUMENT_PRIVACY, DOCUMENT_TERMS
from users.models import TermsAcceptance


def test_post_terms_acceptance_unauthenticated_returns_401(api_client):
    response = api_client.post(
        "/v1/me/terms-acceptance/", {"document_type": DOCUMENT_TERMS}, format="json"
    )
    assert response.status_code == 401


def test_post_terms_acceptance_records_row(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.post(
        "/v1/me/terms-acceptance/", {"document_type": DOCUMENT_PRIVACY}, format="json"
    )
    assert response.status_code == 201
    acceptance = TermsAcceptance.objects.get(user=user_alice, document_type=DOCUMENT_PRIVACY)
    # Version par défaut = version courante du document.
    assert acceptance.version == CURRENT_LEGAL_VERSIONS[DOCUMENT_PRIVACY]


def test_post_terms_acceptance_is_idempotent(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    payload = {"document_type": DOCUMENT_TERMS}
    first = api_client.post("/v1/me/terms-acceptance/", payload, format="json")
    second = api_client.post("/v1/me/terms-acceptance/", payload, format="json")
    # 201 à la création, 200 sur ré-acceptation de la même version.
    assert first.status_code == 201
    assert second.status_code == 200
    # Contrainte unique (user, document_type, version) → une seule ligne.
    assert (
        TermsAcceptance.objects.filter(user=user_alice, document_type=DOCUMENT_TERMS).count() == 1
    )


def test_terms_acceptance_appears_in_export(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    api_client.post("/v1/me/terms-acceptance/", {"document_type": DOCUMENT_TERMS}, format="json")
    data = api_client.get("/v1/me/export/").json()
    doc_types = {entry["document_type"] for entry in data["terms_acceptances"]}
    assert DOCUMENT_TERMS in doc_types


def test_terms_acceptance_cascade_deleted_with_user(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    api_client.post("/v1/me/terms-acceptance/", {"document_type": DOCUMENT_TERMS}, format="json")
    api_client.delete("/v1/me/", {"password": "pw"}, format="json")
    assert not TermsAcceptance.objects.filter(user_id=user_alice.pk).exists()
