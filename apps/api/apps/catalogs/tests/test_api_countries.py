"""Tests de l'endpoint /v1/countries/ (CountryViewSet).

Le viewset utilise un lookup_field='code' avec lookup_value_regex='[A-Z]{2}' :
seuls les codes en majuscules sont acceptés, les minuscules renvoient 404.
"""

import pytest


@pytest.mark.django_db
class TestCountryList:
    def test_list_renvoie_les_pays(self, api_client, country_de, country_pl, country_jp):
        response = api_client.get("/v1/countries/")
        assert response.status_code == 200
        body = response.json()
        assert "results" in body
        codes = {c["code"] for c in body["results"]}
        assert {"DE", "PL", "JP"} <= codes

    def test_list_paginee_via_taxonomy_pagination(self, api_client, country_de, country_pl):
        # TaxonomyPagination expose page_size=1000 avec le format DRF standard.
        response = api_client.get("/v1/countries/")
        assert response.status_code == 200
        body = response.json()
        # La réponse doit contenir au moins `results` (format paginé DRF).
        assert "results" in body
        assert "count" in body

    def test_list_expose_les_champs_attendus(self, api_client, country_de):
        response = api_client.get("/v1/countries/")
        assert response.status_code == 200
        pays = next(c for c in response.json()["results"] if c["code"] == "DE")
        assert "code" in pays
        assert "name" in pays
        assert "slug" in pays
        assert "macro_region" in pays
        # flag est nullable mais toujours présent dans la réponse sérialisée.
        assert "flag" in pays


@pytest.mark.django_db
class TestCountryRetrieve:
    def test_retrieve_par_code_iso_majuscules(self, api_client, country_de):
        response = api_client.get("/v1/countries/DE/")
        assert response.status_code == 200
        body = response.json()
        assert body["code"] == "DE"
        # Le nom est celui de la fixture (get_or_create) ou de la migration de seed.
        # On vérifie le code et la macro_region, pas le nom dont la langue peut varier.
        assert body["macro_region"] == "EUROPE"

    def test_code_en_minuscules_renvoie_404(self, api_client, country_de):
        # lookup_value_regex='[A-Z]{2}' : la regex ne matche pas les minuscules,
        # Django retourne une 404 avant même d'interroger la DB.
        response = api_client.get("/v1/countries/de/")
        assert response.status_code == 404

    def test_code_inconnu_renvoie_404(self, api_client):
        # Aucun pays avec ce code → 404.
        response = api_client.get("/v1/countries/XX/")
        assert response.status_code == 404

    def test_retrieve_japon(self, api_client, country_jp):
        response = api_client.get("/v1/countries/JP/")
        assert response.status_code == 200
        assert response.json()["macro_region"] == "ASIA"


@pytest.mark.django_db
class TestCountryFilter:
    def test_filtre_macro_region_europe_inclut_de_et_pl(
        self, api_client, country_de, country_pl, country_jp
    ):
        response = api_client.get("/v1/countries/?macro_region=EUROPE")
        assert response.status_code == 200
        codes = {c["code"] for c in response.json()["results"]}
        assert "DE" in codes
        assert "PL" in codes
        assert "JP" not in codes

    def test_filtre_macro_region_asia_inclut_jp(self, api_client, country_de, country_jp):
        response = api_client.get("/v1/countries/?macro_region=ASIA")
        assert response.status_code == 200
        codes = {c["code"] for c in response.json()["results"]}
        assert "JP" in codes
        assert "DE" not in codes

    def test_macro_region_inconnue_renvoie_400(self, api_client, country_de, country_pl):
        # filterset_fields génère un ChoiceFilter depuis les choices du modèle :
        # django-filter valide la valeur contre la liste des choices et renvoie 400
        # si elle n'en fait pas partie. Comportement figé : le front doit envoyer
        # une macro_region valide (EUROPE, ASIA, NORTH_AMERICA, ...).
        response = api_client.get("/v1/countries/?macro_region=UNKNOWN_REGION")
        assert response.status_code == 400
