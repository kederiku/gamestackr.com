"""Tests de l'endpoint public des documents légaux + substitution des variables."""

import pytest
from legal.models import LegalDocument, LegalVariable
from legal.render import EMPTY_PLACEHOLDER

pytestmark = pytest.mark.django_db


def test_endpoint_is_public(api_client):
    # Aucune auth requise.
    assert api_client.get("/v1/legal/privacy/").status_code == 200


def test_retrieve_returns_document_with_ordered_sections(api_client):
    data = api_client.get("/v1/legal/privacy/").json()
    assert data["slug"] == "/confidentialite"
    assert data["version"] == "2026-06-02"
    ids = [s["id"] for s in data["sections"]]
    # Ancres stables + ordre préservé (référencées ailleurs : #youtube, #droits).
    assert ids[0] == "responsable"
    assert "youtube" in ids
    assert "droits" in ids


def test_list_returns_four_documents(api_client):
    data = api_client.get("/v1/legal/").json()
    keys = {d["slug"] for d in data}
    assert keys == {"/confidentialite", "/mentions-legales", "/cgu", "/cookies"}


def test_unknown_key_returns_404(api_client):
    assert api_client.get("/v1/legal/inconnu/").status_code == 404


def test_unknown_key_short_circuits_before_db(api_client, django_assert_num_queries):
    # Une clé inconnue est rejetée AVANT tout accès DB/Redis (validation contre
    # le set fixe des 4 clés connues) : pas de query 404 répétée à chaque hit.
    with django_assert_num_queries(0):
        assert api_client.get("/v1/legal/unknown/").status_code == 404


def test_empty_variable_renders_placeholder(api_client):
    data = api_client.get("/v1/legal/privacy/").json()
    responsable = next(s for s in data["sections"] if s["id"] == "responsable")
    # Variables vides au seed → marqueur visible.
    assert EMPTY_PLACEHOLDER in responsable["body"]


@pytest.mark.django_db
def test_filled_variable_is_substituted(api_client):
    # Première lecture (vide).
    api_client.get("/v1/legal/privacy/")
    # On renseigne la variable → le signal post_save invalide le cache.
    var = LegalVariable.objects.get(key="editeur_nom")
    var.value = "Jean Dupont"
    var.save()

    data = api_client.get("/v1/legal/privacy/").json()
    responsable = next(s for s in data["sections"] if s["id"] == "responsable")
    # editeur_nom est désormais substitué (contact_email reste vide → placeholder).
    assert "Jean Dupont" in responsable["body"]


@pytest.mark.django_db
def test_consent_types_are_seeded_correctly():
    by_key = dict(LegalDocument.objects.values_list("key", "consent_type"))
    assert by_key["privacy"] == "privacy"
    assert by_key["terms"] == "terms"
    assert by_key["legal_notice"] == ""
    assert by_key["cookies"] == ""


@pytest.mark.django_db
def test_keys_and_paths_match_web_routes():
    """Contrat anti-désync : les 4 clés/chemins doivent rester alignés avec les
    routes web (apps/web/src/router.tsx) et les LEGAL_PATHS de @gamestackr/constants."""
    expected = {
        "privacy": "/confidentialite",
        "terms": "/cgu",
        "legal_notice": "/mentions-legales",
        "cookies": "/cookies",
    }
    assert dict(LegalDocument.objects.values_list("key", "path")) == expected
