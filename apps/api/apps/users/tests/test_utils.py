"""Tests unitaires de `users.utils.get_client_ip`."""

from rest_framework.test import APIRequestFactory
from users.utils import get_client_ip

_factory = APIRequestFactory()


def _request(**meta):
    request = _factory.get("/")
    request.META.update(meta)
    return request


def test_uses_first_x_forwarded_for_entry():
    req = _request(HTTP_X_FORWARDED_FOR="203.0.113.7, 10.0.0.1", REMOTE_ADDR="10.0.0.1")
    assert get_client_ip(req) == "203.0.113.7"


def test_falls_back_to_remote_addr():
    req = _request(REMOTE_ADDR="198.51.100.2")
    assert get_client_ip(req) == "198.51.100.2"


def test_returns_none_when_nothing_resolvable():
    req = _request()
    req.META.pop("REMOTE_ADDR", None)
    assert get_client_ip(req) is None


def test_empty_x_forwarded_for_falls_back():
    req = _request(HTTP_X_FORWARDED_FOR="", REMOTE_ADDR="198.51.100.9")
    assert get_client_ip(req) == "198.51.100.9"
