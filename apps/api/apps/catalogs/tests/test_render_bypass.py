"""Test de l'exemption de throttle pour le serveur SSR first-party.

Le serveur de rendu (web SSR) joint ``X-Render-Token`` ; quand il matche
``settings.RENDER_BYPASS_TOKEN``, il est exempté du throttle (cf.
core/throttling.py). Le public, lui, reste throttlé.

Même pattern que test_search_throttle.py : on patch THROTTLE_RATES (lié au
chargement) et on force la throttle class sur GameViewSet.
"""

import pytest
from catalogs.views import GameViewSet
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient
from rest_framework.throttling import SimpleRateThrottle

from core.throttling import ExemptAnonRateThrottle, _is_trusted_renderer


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture(autouse=True)
def _clear_throttle_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def _force_anon_throttle():
    """Force un throttle anon bas (2/min) pour le saturer en quelques calls."""
    original_classes = GameViewSet.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    GameViewSet.throttle_classes = [ExemptAnonRateThrottle]
    SimpleRateThrottle.THROTTLE_RATES = {"anon": "2/min"}
    yield
    GameViewSet.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates


@pytest.mark.django_db
@override_settings(RENDER_BYPASS_TOKEN="test-secret")
def test_anon_is_throttled_without_render_token(api_client, _force_anon_throttle):
    statuses = [api_client.get("/v1/games/").status_code for _ in range(3)]
    assert statuses[:2] == [200, 200]
    assert statuses[2] == 429


@pytest.mark.django_db
@override_settings(RENDER_BYPASS_TOKEN="test-secret")
def test_trusted_renderer_with_token_bypasses_throttle(api_client, _force_anon_throttle):
    statuses = [
        api_client.get("/v1/games/", HTTP_X_RENDER_TOKEN="test-secret").status_code
        for _ in range(5)
    ]
    assert all(code == 200 for code in statuses)


@pytest.mark.django_db
@override_settings(RENDER_BYPASS_TOKEN="test-secret")
def test_wrong_token_does_not_bypass(api_client, _force_anon_throttle):
    statuses = [
        api_client.get("/v1/games/", HTTP_X_RENDER_TOKEN="wrong").status_code for _ in range(3)
    ]
    assert statuses[2] == 429


@pytest.mark.django_db
@override_settings(RENDER_BYPASS_TOKEN="")
def test_empty_token_setting_disables_bypass(api_client, _force_anon_throttle):
    """Token non configuré → header ignoré, throttle normal (défaut sûr)."""
    statuses = [api_client.get("/v1/games/", HTTP_X_RENDER_TOKEN="").status_code for _ in range(3)]
    assert statuses[2] == 429


class _FakeRequest:
    """Requête minimale pour tester `_is_trusted_renderer` (méthode + headers)."""

    def __init__(self, method: str, token: str | None):
        self.method = method
        self.headers = {"X-Render-Token": token} if token is not None else {}


@override_settings(RENDER_BYPASS_TOKEN="test-secret")
def test_render_token_exempts_only_safe_methods():
    """Le bon token n'exempte QUE les méthodes sûres (lecture catalogue SSR).

    Même avec le bon token, une méthode d'écriture (POST/PUT/DELETE) n'est jamais
    exemptée → si le token fuite, pas de contournement du throttle sur les
    endpoints sensibles (register, login, suppression de compte…).
    """
    assert _is_trusted_renderer(_FakeRequest("GET", "test-secret")) is True
    assert _is_trusted_renderer(_FakeRequest("HEAD", "test-secret")) is True
    assert _is_trusted_renderer(_FakeRequest("POST", "test-secret")) is False
    assert _is_trusted_renderer(_FakeRequest("PUT", "test-secret")) is False
    assert _is_trusted_renderer(_FakeRequest("DELETE", "test-secret")) is False
    # Mauvais token sur méthode sûre : toujours pas d'exemption.
    assert _is_trusted_renderer(_FakeRequest("GET", "wrong")) is False
