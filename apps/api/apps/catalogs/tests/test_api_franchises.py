import pytest


@pytest.mark.django_db
def test_list_returns_franchises(api_client, franchise_witcher):
    response = api_client.get("/api/franchises/")
    assert response.status_code == 200
    slugs = {f["slug"] for f in response.json()["results"]}
    assert "the-witcher" in slugs


@pytest.mark.django_db
def test_detail_by_slug(api_client, franchise_witcher):
    response = api_client.get("/api/franchises/the-witcher/")
    assert response.status_code == 200
    assert response.json()["name"] == "The Witcher"


@pytest.mark.django_db
def test_detail_unknown_slug_returns_404(api_client):
    response = api_client.get("/api/franchises/does-not-exist/")
    assert response.status_code == 404
