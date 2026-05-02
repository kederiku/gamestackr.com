import pytest
from catalogs.models import Tag


@pytest.fixture
def some_tags(db) -> list[Tag]:
    return [
        Tag.objects.create(name="Multijoueur"),
        Tag.objects.create(name="Indie"),
        Tag.objects.create(name="Halloween 2026"),
    ]


@pytest.mark.django_db
def test_list_returns_existing_tags(api_client, some_tags):
    response = api_client.get("/api/tags/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 3
    slugs = {t["slug"] for t in body["results"]}
    assert slugs == {"multijoueur", "indie", "halloween-2026"}


@pytest.mark.django_db
def test_list_is_empty_without_tags(api_client):
    response = api_client.get("/api/tags/")
    assert response.status_code == 200
    assert response.json()["count"] == 0


@pytest.mark.django_db
def test_detail_by_slug(api_client, some_tags):
    response = api_client.get("/api/tags/indie/")
    assert response.status_code == 200
    assert response.json()["name"] == "Indie"


@pytest.mark.django_db
def test_detail_unknown_slug_returns_404(api_client):
    response = api_client.get("/api/tags/does-not-exist/")
    assert response.status_code == 404
