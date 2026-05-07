"""Tests pour `/v1/companies/` — list, retrieve, filtre `has_games`."""

import pytest
from catalogs.models import Company, GameCompany


@pytest.mark.django_db
def test_list_returns_all_companies(api_client, company_fromsoftware, company_bandai):
    response = api_client.get("/v1/companies/")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()["results"]}
    assert {company_fromsoftware.slug, company_bandai.slug}.issubset(slugs)


@pytest.mark.django_db
def test_has_games_filter_excludes_companies_without_games(
    api_client, company_fromsoftware, company_bandai, game_elden_ring
):
    """`?has_games=true` ne retourne que les studios ayant ≥1 jeu rattaché.
    company_fromsoftware est attaché à game_elden_ring via GameCompany ;
    company_bandai n'a aucun jeu → exclu."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )

    response = api_client.get("/v1/companies/?has_games=true")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()["results"]}
    assert company_fromsoftware.slug in slugs
    assert company_bandai.slug not in slugs


@pytest.mark.django_db
def test_has_games_dedupes_when_multiple_roles(
    api_client, company_fromsoftware, game_elden_ring
):
    """Un studio dev+publisher du même jeu ne doit pas être listé 2x.
    (Le filterset utilise `Count("games__game", distinct=True)`)."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="PUBLISHER"
    )
    response = api_client.get("/v1/companies/?has_games=true")
    slugs = [c["slug"] for c in response.json()["results"]]
    assert slugs.count(company_fromsoftware.slug) == 1


@pytest.mark.django_db
def test_search_filter_matches_substring(api_client):
    Company.objects.create(name="FromSoftware")
    Company.objects.create(name="From the Stars")
    Company.objects.create(name="Bandai Namco")

    response = api_client.get("/v1/companies/?search=from")
    names = {c["name"] for c in response.json()["results"]}
    assert names == {"FromSoftware", "From the Stars"}


@pytest.mark.django_db
def test_detail_includes_description_and_games_count(
    api_client, company_fromsoftware, game_elden_ring
):
    """Le retrieve sert `CompanyDetailSerializer` avec games_count annoté
    (jeux distincts, pas comptage des rôles)."""
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER"
    )
    GameCompany.objects.create(
        game=game_elden_ring, company=company_fromsoftware, role="PUBLISHER"
    )
    company_fromsoftware.description = "Studio japonais."
    company_fromsoftware.save()

    response = api_client.get(f"/v1/companies/{company_fromsoftware.slug}/")
    body = response.json()
    assert body["description"] == "Studio japonais."
    assert body["games_count"] == 1  # 1 jeu, pas 2 rôles
