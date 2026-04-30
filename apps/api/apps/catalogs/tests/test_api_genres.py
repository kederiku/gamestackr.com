import pytest
from catalogs.models import Genre


@pytest.fixture
def some_genres(db) -> list[Genre]:
    return [
        Genre.objects.create(name="Action"),
        Genre.objects.create(name="RPG"),
        Genre.objects.create(name="Strategy"),
    ]


@pytest.mark.django_db
def test_list_returns_existing_genres(api_client, some_genres):
    response = api_client.get("/api/genres/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 3
    slugs = {g["slug"] for g in body["results"]}
    assert slugs == {"action", "rpg", "strategy"}


@pytest.mark.django_db
def test_list_is_empty_without_genres(api_client):
    response = api_client.get("/api/genres/")
    assert response.status_code == 200
    assert response.json()["count"] == 0


@pytest.mark.django_db
def test_detail_by_slug(api_client, some_genres):
    response = api_client.get("/api/genres/rpg/")
    assert response.status_code == 200
    assert response.json()["name"] == "RPG"


@pytest.mark.django_db
def test_detail_unknown_slug_returns_404(api_client):
    response = api_client.get("/api/genres/does-not-exist/")
    assert response.status_code == 404
