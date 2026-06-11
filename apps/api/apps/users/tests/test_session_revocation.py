"""Tests de la révocation de sessions (UserSecurity.sessions_invalidated_at).

Un access token émis avant un reset/changement de mot de passe doit être
immédiatement rejeté, même si sa signature est encore valide.

Couvre :
- revoke_all_sessions positionne la borne en DB ET en cache.
- sessions_invalidated_ts lit d'abord le cache, puis la DB.
- JWTCookieAuthentication rejette un access dont l'iat < borne (Bearer + cookie).
- Un access émis APRÈS la borne est accepté.
"""

import pytest
from django.core.cache import cache
from rest_framework_simplejwt.tokens import RefreshToken
from users.auth.sessions import _CACHE_KEY, revoke_all_sessions, sessions_invalidated_ts
from users.models import UserSecurity

# ─── Service sessions.py ────────────────────────────────────────────────────


@pytest.mark.django_db
def test_revoke_all_sessions_creates_user_security_record(user_alice):
    revoke_all_sessions(user_alice)
    assert UserSecurity.objects.filter(
        user=user_alice, sessions_invalidated_at__isnull=False
    ).exists()


@pytest.mark.django_db
def test_revoke_all_sessions_writes_cache(user_alice):
    revoke_all_sessions(user_alice)
    key = _CACHE_KEY.format(uid=user_alice.pk)
    cached = cache.get(key)
    assert cached is not None
    assert cached > 0


@pytest.mark.django_db
def test_sessions_invalidated_ts_returns_none_when_no_revocation(user_alice):
    result = sessions_invalidated_ts(user_alice.pk)
    assert result is None


@pytest.mark.django_db
def test_sessions_invalidated_ts_returns_timestamp_after_revocation(user_alice):
    revoke_all_sessions(user_alice)
    ts = sessions_invalidated_ts(user_alice.pk)
    assert ts is not None
    assert ts > 0


@pytest.mark.django_db
def test_sessions_invalidated_ts_reads_from_cache_first(user_alice):
    """La valeur doit être récupérée depuis le cache sans requête DB."""
    revoke_all_sessions(user_alice)
    # Supprimer l'entrée DB pour forcer la lecture cache-only.
    UserSecurity.objects.filter(user=user_alice).delete()
    ts = sessions_invalidated_ts(user_alice.pk)
    # Le cache ayant été écrit par revoke_all_sessions, la valeur est toujours là.
    assert ts is not None


@pytest.mark.django_db
def test_sessions_invalidated_ts_falls_back_to_db_when_cache_miss(user_alice):
    revoke_all_sessions(user_alice)
    # Vider le cache pour forcer le fallback DB.
    cache.clear()
    ts = sessions_invalidated_ts(user_alice.pk)
    assert ts is not None


# ─── Intégration : Bearer token rejeté après révocation ─────────────────────


@pytest.mark.django_db
def test_access_token_issued_before_revocation_is_rejected(api_client, user_alice):
    """Un access émis avant la borne sessions_invalidated_at doit être refusé.

    La borne est positionnée dans le futur (+2s) pour garantir que
    iat (entier-seconde) < revoked_ts même quand les deux tombent dans la même
    seconde (condition strictement inférieure dans cookie_auth.py).
    """
    from datetime import timedelta

    from django.utils import timezone

    # Obtenir un access token.
    token_resp = api_client.post(
        "/v1/auth/token/",
        {"username": "alice", "password": "pw"},
        format="json",
    )
    old_access = token_resp.json()["access"]

    # Positionner la borne dans le futur pour garantir iat < revoked_ts.
    future = timezone.now() + timedelta(seconds=2)
    UserSecurity.objects.update_or_create(
        user=user_alice, defaults={"sessions_invalidated_at": future}
    )
    cache.set(_CACHE_KEY.format(uid=user_alice.pk), future.timestamp(), timeout=1200)

    # L'accès avec l'ancien token doit échouer.
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {old_access}")
    response = api_client.get("/v1/me/")
    assert response.status_code == 401


@pytest.mark.django_db
def test_access_token_issued_after_revocation_is_accepted(api_client, user_alice):
    """Un access émis APRÈS la révocation doit être accepté."""
    revoke_all_sessions(user_alice)

    # Nouvel access (émis après la borne).
    token_resp = api_client.post(
        "/v1/auth/token/",
        {"username": "alice", "password": "pw"},
        format="json",
    )
    new_access = token_resp.json()["access"]

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_access}")
    response = api_client.get("/v1/me/")
    assert response.status_code == 200


@pytest.mark.django_db
def test_cookie_access_issued_before_revocation_is_rejected(api_client, user_alice):
    """Même comportement pour un access transporté par cookie (web).

    La borne est positionnée dans le futur (+2s) pour garantir iat < revoked_ts.
    Avec cookie, JWTCookieAuthentication.authenticate() intercepte InvalidToken
    et retombe sur Bearer (absent) → requête anonyme → 401 sur endpoint protégé.
    """
    from datetime import timedelta

    from django.utils import timezone

    # Login web → cookie access posé.
    api_client.post(
        "/v1/auth/web/login/",
        {"username": "alice", "password": "pw"},
        format="json",
    )
    # Vérifier que /v1/me/ fonctionne avant révocation.
    assert api_client.get("/v1/me/").status_code == 200

    # Positionner la borne dans le futur pour garantir iat < revoked_ts.
    future = timezone.now() + timedelta(seconds=2)
    UserSecurity.objects.update_or_create(
        user=user_alice, defaults={"sessions_invalidated_at": future}
    )
    cache.set(_CACHE_KEY.format(uid=user_alice.pk), future.timestamp(), timeout=1200)

    # Le cookie access est identique (httpOnly, le front ne peut pas l'effacer) →
    # doit être refusé → requête anonyme → 401.
    response = api_client.get("/v1/me/")
    assert response.status_code == 401


@pytest.mark.django_db
def test_revoke_all_sessions_blacklists_outstanding_refresh_tokens(user_alice):
    """revoke_all_sessions doit blacklister les refresh tokens existants."""
    from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

    # Créer un refresh pour que OutstandingToken soit peuplé.
    RefreshToken.for_user(user_alice)
    assert OutstandingToken.objects.filter(user=user_alice).exists()

    revoke_all_sessions(user_alice)

    # Tous les outstanding tokens doivent être blacklistés.
    outstanding_ids = OutstandingToken.objects.filter(user=user_alice).values_list("pk", flat=True)
    blacklisted_ids = BlacklistedToken.objects.filter(token_id__in=outstanding_ids).values_list(
        "token_id", flat=True
    )
    assert set(outstanding_ids) == set(blacklisted_ids)
