"""Vérifie que le scope throttle `auth` limite les tentatives de login.

DRF lie `APIView.throttle_classes` à `api_settings.DEFAULT_THROTTLE_CLASSES`
et `SimpleRateThrottle.THROTTLE_RATES` à `api_settings.DEFAULT_THROTTLE_RATES`
au chargement des classes — donc `@override_settings(REST_FRAMEWORK=...)`
ne propage rien. On patch ces deux attributs directement le temps du test.
"""

import pytest
from django.core.cache import cache
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
from users.auth.views import WebLoginView

from core.urls import _ThrottledTokenObtainPairView

# `api_client` : voir le conftest racine apps/api/conftest.py.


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


@pytest.fixture
def _force_username_throttle():
    """Active uniquement LoginUsernameRateThrottle (3/min) sur WebLoginView.

    `throttle_classes` vidé : le throttle par-username est ajouté par
    `WebLoginView.get_throttles()` dès que son rate est configuré.
    """
    original_classes = WebLoginView.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    WebLoginView.throttle_classes = []
    SimpleRateThrottle.THROTTLE_RATES = {"login_username": "3/min"}
    yield
    WebLoginView.throttle_classes = original_classes
    SimpleRateThrottle.THROTTLE_RATES = original_rates


@pytest.fixture
def _force_username_throttle_on_token_view():
    """Active uniquement LoginUsernameRateThrottle (3/min) sur le login mobile.

    Même mécanique que `_force_username_throttle` : `throttle_classes` vidé,
    le throttle par-username est ajouté par
    `_ThrottledTokenObtainPairView.get_throttles()` dès que son rate est
    configuré.
    """
    original_classes = _ThrottledTokenObtainPairView.throttle_classes
    original_rates = SimpleRateThrottle.THROTTLE_RATES
    _ThrottledTokenObtainPairView.throttle_classes = []
    SimpleRateThrottle.THROTTLE_RATES = {"login_username": "3/min"}
    yield
    _ThrottledTokenObtainPairView.throttle_classes = original_classes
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


@pytest.mark.django_db
def test_login_throttles_per_username(api_client, _force_username_throttle):
    """Le throttle par-username borne les tentatives sur un compte précis."""
    statuses = [
        api_client.post(
            "/v1/auth/web/login/", {"username": "victim", "password": "x"}, format="json"
        ).status_code
        for _ in range(4)
    ]
    assert statuses == [401, 401, 401, 429]


@pytest.mark.django_db
def test_token_obtain_throttles_per_username(api_client, _force_username_throttle_on_token_view):
    """`/v1/auth/token/` (login mobile) borne aussi le brute-force par-username.

    Non-régression : la vue SimpleJWT doit appliquer LoginUsernameRateThrottle
    exactement comme WebLoginView — sinon le login mobile reste brute-forçable
    en distribué (plusieurs IP visant le même compte).
    """
    statuses = [
        api_client.post(
            "/v1/auth/token/", {"username": "victim", "password": "x"}, format="json"
        ).status_code
        for _ in range(4)
    ]
    assert statuses == [401, 401, 401, 429]


@pytest.mark.django_db
def test_username_throttle_is_independent_per_account(api_client, _force_username_throttle):
    """Cibler un username n'épuise pas le quota d'un autre (clés séparées)."""
    for _ in range(3):
        api_client.post(
            "/v1/auth/web/login/", {"username": "victim", "password": "x"}, format="json"
        )
    # `victim` est désormais throttlé, mais un autre compte reste accessible.
    other = api_client.post(
        "/v1/auth/web/login/", {"username": "other", "password": "x"}, format="json"
    )
    assert other.status_code == 401
