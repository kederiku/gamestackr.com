"""Tests de `validate_production_settings` (garde-fous settings prod)."""

import pytest
from django.core.exceptions import ImproperlyConfigured

from core.settings.validators import (
    INSECURE_SECRET_KEY,
    MIN_SECRET_KEY_LENGTH,
    validate_production_settings,
)

_VALID_SECRET = "x" * MIN_SECRET_KEY_LENGTH


def test_valid_config_passes():
    # Ne lève pas : config saine.
    validate_production_settings(
        allowed_hosts=["gamestackr.com"],
        debug=False,
        secret_key=_VALID_SECRET,
    )


def test_debug_true_is_rejected():
    with pytest.raises(ImproperlyConfigured, match="DEBUG"):
        validate_production_settings(
            allowed_hosts=["gamestackr.com"],
            debug=True,
            secret_key=_VALID_SECRET,
        )


def test_empty_allowed_hosts_is_rejected():
    with pytest.raises(ImproperlyConfigured, match="ALLOWED_HOSTS"):
        validate_production_settings(
            allowed_hosts=[],
            debug=False,
            secret_key=_VALID_SECRET,
        )


def test_wildcard_allowed_hosts_is_rejected():
    with pytest.raises(ImproperlyConfigured, match="wildcard"):
        validate_production_settings(
            allowed_hosts=["*"],
            debug=False,
            secret_key=_VALID_SECRET,
        )


def test_bootstrap_secret_key_is_rejected():
    with pytest.raises(ImproperlyConfigured, match="SECRET_KEY"):
        validate_production_settings(
            allowed_hosts=["gamestackr.com"],
            debug=False,
            secret_key=INSECURE_SECRET_KEY,
        )


def test_short_secret_key_is_rejected():
    with pytest.raises(ImproperlyConfigured, match="caractères"):
        validate_production_settings(
            allowed_hosts=["gamestackr.com"],
            debug=False,
            secret_key="too-short",
        )


def test_session_cookie_httponly_false_is_rejected():
    with pytest.raises(ImproperlyConfigured, match="SESSION_COOKIE_HTTPONLY"):
        validate_production_settings(
            allowed_hosts=["gamestackr.com"],
            debug=False,
            secret_key=_VALID_SECRET,
            session_cookie_httponly=False,
        )


def test_csrf_cookie_httponly_false_is_rejected():
    with pytest.raises(ImproperlyConfigured, match="CSRF_COOKIE_HTTPONLY"):
        validate_production_settings(
            allowed_hosts=["gamestackr.com"],
            debug=False,
            secret_key=_VALID_SECRET,
            csrf_cookie_httponly=False,
        )


def test_multiple_errors_are_aggregated():
    with pytest.raises(ImproperlyConfigured) as exc_info:
        validate_production_settings(allowed_hosts=[], debug=True, secret_key="")
    message = str(exc_info.value)
    assert "DEBUG" in message
    assert "ALLOWED_HOSTS" in message
    assert "SECRET_KEY" in message
