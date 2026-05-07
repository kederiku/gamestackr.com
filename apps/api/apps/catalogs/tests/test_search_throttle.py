"""Test du throttle scope `search` sur GameViewSet.

Pattern similaire à `users/tests/test_throttling.py` : DRF lie THROTTLE_RATES
au chargement, donc `@override_settings` ne propage pas. On patch directement
SimpleRateThrottle.THROTTLE_RATES le temps du test.
"""

import pytest
from catalogs.views import GameViewSet
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture(autouse=True)
def _clear_throttle_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def _force_search_throttle():
    """Force un throttle search bas pour pouvoir le saturer en quelques calls."""
    original_classes = GameViewSet.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    GameViewSet.throttle_classes = [ScopedRateThrottle]
    SimpleRateThrottle.THROTTLE_RATES = {"search": "3/min"}
    yield
    GameViewSet.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates


@pytest.mark.django_db
def test_search_endpoint_throttles_when_query_has_search(api_client, _force_search_throttle):
    statuses = [
        api_client.get("/v1/games/?search=witcher").status_code for _ in range(4)
    ]
    assert statuses[:3] == [200, 200, 200]
    assert statuses[3] == 429


@pytest.mark.django_db
def test_browse_without_search_param_not_throttled_by_search_scope(
    api_client, _force_search_throttle
):
    """Le throttle `search` ne doit pas pénaliser un browse normal sans `?search=`."""
    statuses = [api_client.get("/v1/games/").status_code for _ in range(5)]
    assert all(code == 200 for code in statuses)
