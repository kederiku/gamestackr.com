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
    response = api_client.get("/v1/genres/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 3
    slugs = {g["slug"] for g in body["results"]}
    assert slugs == {"action", "rpg", "strategy"}


@pytest.mark.django_db
def test_list_is_empty_without_genres(api_client):
    response = api_client.get("/v1/genres/")
    assert response.status_code == 200
    assert response.json()["count"] == 0


@pytest.mark.django_db
def test_detail_by_slug(api_client, some_genres):
    response = api_client.get("/v1/genres/rpg/")
    assert response.status_code == 200
    assert response.json()["name"] == "RPG"


@pytest.mark.django_db
def test_detail_unknown_slug_returns_404(api_client):
    response = api_client.get("/v1/genres/does-not-exist/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_detail_includes_description_and_games_count(api_client, game_witcher_3, game_hades):
    """Le retrieve sert `GenreDetailSerializer` : ajoute description + games_count
    (pas exposés sur le list pour économiser le payload). Les fixtures attachent
    `game_witcher_3` au genre `test-rpg` et `game_hades` à `test-action`."""
    rpg = Genre.objects.get(slug="test-rpg")
    rpg.description = "Role-playing games."
    rpg.save()

    response = api_client.get("/v1/genres/test-rpg/")
    assert response.status_code == 200
    body = response.json()
    assert body["description"] == "Role-playing games."
    assert body["games_count"] == 1


@pytest.mark.django_db
def test_list_includes_games_count_excludes_description(api_client, some_genres):
    """Le list reste sans `description` (perf payload sur autocompletes)
    mais inclut désormais `games_count` (annoté côté viewset) — utilisé
    notamment par la home pour filtrer les genres avec assez de contenu
    avant de monter les carousels (évite N×fetch sur des rows vides)."""
    response = api_client.get("/v1/genres/")
    body = response.json()
    first = body["results"][0]
    assert "description" not in first
    assert "games_count" in first
    assert isinstance(first["games_count"], int)
