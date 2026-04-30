import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(
        username="alice",
        email="alice@example.com",
        password="testpass123",
        first_name="Alice",
    )


def test_me_unauthenticated_returns_401(api_client):
    response = api_client.get("/api/me/")
    assert response.status_code == 401


def test_me_authenticated_returns_user(api_client, user):
    api_client.force_authenticate(user=user)
    response = api_client.get("/api/me/")
    assert response.status_code == 200
    data = response.json()
    assert data["username"] == "alice"
    assert data["email"] == "alice@example.com"
    assert data["first_name"] == "Alice"
    assert "password" not in data
