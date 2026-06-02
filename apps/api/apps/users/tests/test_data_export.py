"""Tests de l'export RGPD — `GET /v1/me/export/` (art. 15 accès + art. 20 portabilité)."""

import pytest
from watch_history.models import WatchSession


def test_export_unauthenticated_returns_401(api_client):
    assert api_client.get("/v1/me/export/").status_code == 401


def test_export_returns_full_profile(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    data = api_client.get("/v1/me/export/").json()
    profile = data["profile"]
    assert profile["username"] == "alice"
    assert profile["email"] == "alice@example.com"
    # L'export est exhaustif : `last_login` est présent (absent de UserSerializer).
    assert "last_login" in profile


def test_export_excludes_password_hash(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    data = api_client.get("/v1/me/export/").json()
    assert "password" not in data["profile"]


def test_export_includes_all_watch_sessions(api_client, user_alice, watch_session):
    api_client.force_authenticate(user=user_alice)
    data = api_client.get("/v1/me/export/").json()
    assert len(data["watch_sessions"]) == WatchSession.objects.filter(user=user_alice).count()
    assert data["watch_sessions"][0]["youtube_id"] == "vid000001"


def test_export_is_scoped_to_requester(api_client, user_alice, user_bob, watch_session):
    # `watch_session` appartient à alice. Bob ne doit rien voir.
    api_client.force_authenticate(user=user_bob)
    data = api_client.get("/v1/me/export/").json()
    assert data["watch_sessions"] == []
    assert data["profile"]["username"] == "bob"


def test_export_is_downloadable_attachment(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.get("/v1/me/export/")
    assert response.status_code == 200
    assert "attachment" in response["Content-Disposition"]
    assert ".json" in response["Content-Disposition"]


@pytest.fixture
def _force_export_throttle():
    from django.core.cache import cache
    from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
    from users.views import UserDataExportView

    original_classes = UserDataExportView.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    UserDataExportView.throttle_classes = [ScopedRateThrottle]
    SimpleRateThrottle.THROTTLE_RATES = {"data_export": "2/min"}
    cache.clear()
    yield
    UserDataExportView.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates
    cache.clear()


def test_export_is_throttled(api_client, user_alice, _force_export_throttle):
    api_client.force_authenticate(user=user_alice)
    statuses = [api_client.get("/v1/me/export/").status_code for _ in range(3)]
    # Rate 2/min → la 3ᵉ requête est bloquée.
    assert statuses == [200, 200, 429]
