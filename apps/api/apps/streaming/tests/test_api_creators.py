import pytest


@pytest.mark.django_db
def test_list_returns_creators(api_client, creator_alice, creator_bob):
    response = api_client.get("/api/creators/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    slugs = {c["slug"] for c in body["results"]}
    assert slugs == {"alice-plays", "bob-streams"}


@pytest.mark.django_db
def test_detail_by_slug(api_client, creator_alice):
    response = api_client.get("/api/creators/alice-plays/")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Alice Plays"
    assert data["channel_url"] == "https://youtube.com/@aliceplays"
    assert data["avatar_url"] == "https://yt3.example.com/alice.jpg"


@pytest.mark.django_db
def test_detail_unknown_slug_returns_404(api_client):
    response = api_client.get("/api/creators/does-not-exist/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_search_by_name(api_client, creator_alice, creator_bob):
    response = api_client.get("/api/creators/?search=alice")
    assert response.status_code == 200
    slugs = {c["slug"] for c in response.json()["results"]}
    assert slugs == {"alice-plays"}
