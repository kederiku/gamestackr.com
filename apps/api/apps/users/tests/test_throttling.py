"""Vérifie que le scope throttle `auth` limite les tentatives de login.

DRF lie `APIView.throttle_classes` à `api_settings.DEFAULT_THROTTLE_CLASSES`
et `SimpleRateThrottle.THROTTLE_RATES` à `api_settings.DEFAULT_THROTTLE_RATES`
au chargement des classes — donc `@override_settings(REST_FRAMEWORK=...)`
ne propage rien. On patch ces deux attributs directement le temps du test.
"""

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
from users.auth.views import WebLoginView


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture(autouse=True)
def _clear_throttle_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def _force_auth_throttle():
    """Active ScopedRateThrottle (5/min) uniquement sur WebLoginView pendant le test."""
    original_classes = WebLoginView.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    WebLoginView.throttle_classes = [ScopedRateThrottle]
    SimpleRateThrottle.THROTTLE_RATES = {"auth": "5/min"}
    yield
    WebLoginView.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates


@pytest.mark.django_db
def test_login_endpoint_throttles_after_five_attempts(api_client, _force_auth_throttle):
    payload = {"username": "ghost", "password": "wrong"}
    statuses = [
        api_client.post("/v1/auth/web/login/", payload, format="json").status_code for _ in range(6)
    ]
    # Les 5 premières tentatives passent (et renvoient 401 car credentials faux).
    assert statuses[:5] == [401, 401, 401, 401, 401]
    # La 6ᵉ est bloquée par le throttle.
    assert statuses[5] == 429
