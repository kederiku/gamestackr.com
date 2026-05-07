"""Tests des endpoints `/health` et `/readiness`."""

import pytest
from rest_framework.test import APIClient


@pytest.fixture
def client() -> APIClient:
    return APIClient()


def test_liveness_returns_ok(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_liveness_does_not_require_auth(client):
    # /health doit être accessible sans cookie / token (LB / monitoring n'auth pas).
    response = client.get("/health")
    assert response.status_code == 200


@pytest.mark.django_db
def test_readiness_pings_db_and_cache(client):
    response = client.get("/readiness")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ready"
    assert body["checks"] == {"database": "ok", "cache": "ok"}


@pytest.mark.django_db
def test_readiness_returns_503_when_cache_fails(client, monkeypatch):
    # Simule une failure du cache : monkeypatch cache.set pour raise.
    from django.core.cache import cache

    def boom(*args, **kwargs):
        raise RuntimeError("redis down")

    monkeypatch.setattr(cache, "set", boom)
    response = client.get("/readiness")
    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "degraded"
    assert "error" in body["checks"]["cache"]
