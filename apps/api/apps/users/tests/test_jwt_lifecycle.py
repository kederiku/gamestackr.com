"""Tests du cycle de vie JWT : rotation refresh, blacklist, expiry, logout.

Couvre les scénarios manquants vs `test_web_auth.py` (qui se concentre sur les
cookies + happy path login/logout) :
- Refresh rotation : un nouveau refresh est émis et l'ancien blacklisté.
- Blacklist after rotation : le refresh consommé n'est plus utilisable.
- Logout invalide effectivement le refresh (pas seulement les cookies).
- Refresh expiré → 401.
- Endpoint Bearer mode (`/v1/auth/token/refresh/`) blacklist correctement.
- outstand() : les refresh rotatés via /v1/auth/web/refresh/ figurent dans
  OutstandingToken et sont donc révocables par MeView.delete / revoke_all_sessions.
- /v1/auth/token/verify/ : token valide → 200, garbage → 401, token blacklisté
  → 401, accès avant revoke_all_sessions → 200 (incohérence documentée).

On utilise `RefreshToken` directement (au lieu de freezegun ou time mocking) :
SimpleJWT expose `set_exp(lifetime=timedelta(...))` qui permet de forger un
token déjà expiré.
"""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from users.auth.cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="bob", email="bob@example.com", password="testpass123")


def _login_web(client: APIClient) -> str:
    """Login via cookies, retourne la valeur du refresh cookie."""
    response = client.post(
        "/v1/auth/web/login/",
        {"username": "bob", "password": "testpass123"},
        format="json",
    )
    assert response.status_code == 200
    return response.cookies[REFRESH_COOKIE_NAME].value


# ---------- Refresh rotation ----------


def test_web_refresh_emits_new_refresh_token(api_client, user):
    """ROTATE_REFRESH_TOKENS=True → le refresh est régénéré à chaque appel."""
    initial_refresh = _login_web(api_client)

    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 200

    new_refresh = response.cookies[REFRESH_COOKIE_NAME].value
    assert new_refresh != initial_refresh, "Le refresh doit être rotaté"


def test_web_refresh_blacklists_previous_refresh(api_client, user):
    """BLACKLIST_AFTER_ROTATION=True → l'ancien refresh devient invalide."""
    initial_refresh = _login_web(api_client)

    # Premier refresh : OK, génère un nouveau token et blackliste l'ancien.
    response_first = api_client.post("/v1/auth/web/refresh/")
    assert response_first.status_code == 200

    # On efface manuellement les cookies posés par la response précédente
    # (sinon api_client garde le nouveau refresh, pas l'ancien) puis on
    # re-pose l'ancien refresh pour vérifier qu'il est rejeté.
    api_client.cookies.clear()
    api_client.cookies[REFRESH_COOKIE_NAME] = initial_refresh

    response_replay = api_client.post("/v1/auth/web/refresh/")
    assert response_replay.status_code == 401, (
        "L'ancien refresh doit être blacklisté après rotation"
    )


# ---------- Logout effective blacklist ----------


def test_web_logout_blacklists_refresh_token(api_client, user):
    """Après logout, le refresh est blacklisté (pas seulement les cookies clear)."""
    refresh_value = _login_web(api_client)

    response = api_client.post("/v1/auth/web/logout/")
    assert response.status_code == 204

    # On force le refresh value à nouveau pour tenter de le réutiliser.
    api_client.cookies.clear()
    api_client.cookies[REFRESH_COOKIE_NAME] = refresh_value
    response_replay = api_client.post("/v1/auth/web/refresh/")
    assert response_replay.status_code == 401, "Refresh blacklisté au logout doit être rejeté"


# ---------- Refresh expiry ----------


def test_expired_refresh_token_returns_401(api_client, user):
    """Un refresh dont l'exp est dans le passé doit échouer le refresh endpoint."""
    refresh = RefreshToken.for_user(user)
    # Force l'expiration : lifetime négatif → exp dans le passé.
    refresh.set_exp(lifetime=timedelta(seconds=-1))

    api_client.cookies[REFRESH_COOKIE_NAME] = str(refresh)
    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 401


# ---------- Bearer mode (mobile) ----------


def test_bearer_refresh_endpoint_rotates_and_blacklists(api_client, user):
    """`/v1/auth/token/refresh/` (mobile) doit aussi rotater + blacklist."""
    # Token initial via /v1/auth/token/
    response_login = api_client.post(
        "/v1/auth/token/",
        {"username": "bob", "password": "testpass123"},
        format="json",
    )
    assert response_login.status_code == 200
    initial_refresh = response_login.json()["refresh"]

    # Refresh une première fois.
    response_first = api_client.post(
        "/v1/auth/token/refresh/",
        {"refresh": initial_refresh},
        format="json",
    )
    assert response_first.status_code == 200
    new_refresh = response_first.json().get("refresh")
    assert new_refresh and new_refresh != initial_refresh

    # Réutiliser l'ancien doit être rejeté.
    response_replay = api_client.post(
        "/v1/auth/token/refresh/",
        {"refresh": initial_refresh},
        format="json",
    )
    assert response_replay.status_code == 401


# ---------- Garbage / corrupted tokens ----------


def test_corrupted_refresh_cookie_returns_401(api_client, user):
    api_client.cookies[REFRESH_COOKIE_NAME] = "not-a-valid-jwt"
    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 401


def test_logout_with_invalid_refresh_still_clears_cookies(api_client, user):
    """Logout best-effort : même si le token est cassé, les cookies sont effacés."""
    # On simule un user authenticated via cookie access valide mais refresh
    # corrompu (cas de cookie corrompu côté client mais access encore actif).
    _login_web(api_client)
    api_client.cookies[REFRESH_COOKIE_NAME] = "garbage"
    response = api_client.post("/v1/auth/web/logout/")
    assert response.status_code == 204
    assert response.cookies[ACCESS_COOKIE_NAME]["max-age"] == 0
    assert response.cookies[REFRESH_COOKIE_NAME]["max-age"] == 0


# ---------- outstand() : refresh rotatés dans OutstandingToken (gap 6) ----------


@pytest.mark.django_db
def test_web_refresh_rotated_token_is_in_outstanding(api_client, user):
    """Le refresh rotaté par WebRefreshView.outstand() figure dans OutstandingToken.

    Sans outstand(), MeView.delete et revoke_all_sessions ne peuvent pas
    blacklister les refresh émis par rotation web → tokens orphelins exploitables
    après suppression du compte. Ce test verrouille la correction.
    """
    _login_web(api_client)

    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 200

    rotated_refresh_str = response.cookies[REFRESH_COOKIE_NAME].value
    # Reconstruire l'objet pour lire le JTI.
    rotated_token = RefreshToken(rotated_refresh_str)
    jti = rotated_token["jti"]

    assert OutstandingToken.objects.filter(jti=jti).exists(), (
        "Le refresh rotaté doit être enregistré dans OutstandingToken via outstand()"
    )


@pytest.mark.django_db
def test_delete_me_blacklists_rotated_web_refresh(api_client, user):
    """Suppression du compte après rotation web → le refresh rotaté est blacklisté.

    Régression documentée : sans outstand(), le refresh rotaté est absent de
    OutstandingToken et DELETE /v1/me/ ne peut pas le révoquer.
    """
    _login_web(api_client)

    # Rotation : émet un nouveau refresh cookie et enregistre dans OutstandingToken.
    refresh_response = api_client.post("/v1/auth/web/refresh/")
    assert refresh_response.status_code == 200
    rotated_refresh_str = refresh_response.cookies[REFRESH_COOKIE_NAME].value

    # Lire le JTI AVANT la suppression (RefreshToken.__init__ lève TokenError si
    # le token est blacklisté, donc on ne peut plus l'instancier après deletion).
    import jwt as pyjwt

    payload = pyjwt.decode(rotated_refresh_str, options={"verify_signature": False})
    jti = payload["jti"]

    # Vérifier que le OutstandingToken existe avant la suppression.
    assert OutstandingToken.objects.filter(jti=jti).exists(), (
        "Le refresh rotaté doit avoir un OutstandingToken (via outstand())"
    )

    # Suppression du compte (mot de passe correct).
    api_client.force_authenticate(user=user)
    delete_response = api_client.delete("/v1/me/", {"password": "testpass123"}, format="json")
    assert delete_response.status_code == 204

    # Le refresh rotaté doit maintenant être blacklisté.
    outstanding = OutstandingToken.objects.filter(jti=jti).first()
    assert outstanding is not None, "OutstandingToken doit exister après suppression"
    assert BlacklistedToken.objects.filter(token=outstanding).exists(), (
        "Le refresh rotaté doit être blacklisté après suppression du compte"
    )


@pytest.mark.django_db
def test_rotated_refresh_unusable_after_delete_me(api_client, user):
    """Après suppression du compte, le refresh rotaté via /v1/auth/web/refresh/
    est bien rejeté par le endpoint de refresh.
    """
    _login_web(api_client)

    # Rotation via l'endpoint web.
    refresh_response = api_client.post("/v1/auth/web/refresh/")
    assert refresh_response.status_code == 200
    rotated_refresh_str = refresh_response.cookies[REFRESH_COOKIE_NAME].value

    # Suppression du compte.
    api_client.force_authenticate(user=user)
    api_client.delete("/v1/me/", {"password": "testpass123"}, format="json")

    # Le refresh rotaté doit être rejeté.
    api_client.cookies.clear()
    api_client.cookies[REFRESH_COOKIE_NAME] = rotated_refresh_str
    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 401, (
        "Le refresh rotaté doit être invalide après suppression du compte"
    )


@pytest.mark.django_db
def test_rotated_refresh_unusable_after_revoke_all_sessions(api_client, user):
    """revoke_all_sessions (changement de mot de passe) révoque aussi les refresh
    rotatés via /v1/auth/web/refresh/.
    """
    from users.auth.sessions import revoke_all_sessions

    _login_web(api_client)

    # Rotation : émet un nouveau refresh enregistré dans OutstandingToken.
    refresh_response = api_client.post("/v1/auth/web/refresh/")
    assert refresh_response.status_code == 200
    rotated_refresh_str = refresh_response.cookies[REFRESH_COOKIE_NAME].value

    # Révocation globale des sessions (simule un changement de mot de passe).
    revoke_all_sessions(user)

    # Le refresh rotaté doit être rejeté.
    api_client.cookies.clear()
    api_client.cookies[REFRESH_COOKIE_NAME] = rotated_refresh_str
    response = api_client.post("/v1/auth/web/refresh/")
    assert response.status_code == 401, (
        "Le refresh rotaté doit être invalide après revoke_all_sessions"
    )


# ---------- /v1/auth/token/verify/ (gap 11) ----------


@pytest.mark.django_db
def test_token_verify_valid_access_returns_200(api_client, user):
    """Un access token valide → 200 sur /v1/auth/token/verify/."""
    refresh = RefreshToken.for_user(user)
    access = str(refresh.access_token)

    response = api_client.post("/v1/auth/token/verify/", {"token": access}, format="json")
    assert response.status_code == 200


@pytest.mark.django_db
def test_token_verify_garbage_token_returns_401(api_client, user):
    """Un token invalide (garbage) → 401 sur /v1/auth/token/verify/."""
    response = api_client.post(
        "/v1/auth/token/verify/", {"token": "not.a.valid.jwt"}, format="json"
    )
    assert response.status_code == 401


@pytest.mark.django_db
def test_token_verify_blacklisted_refresh_returns_401(api_client, user):
    """Un refresh blacklisté (après logout ou rotation) → 401 sur verify.

    TokenVerifySerializer vérifie la blacklist quand BLACKLIST_AFTER_ROTATION=True
    et token_blacklist est installé — ce test verrouille ce comportement.
    """
    # Capturer la valeur du refresh AVANT le logout (après logout le cookie
    # est effacé côté serveur et api_client ne le relit plus correctement).
    _login_web(api_client)
    refresh_str = str(api_client.cookies[REFRESH_COOKIE_NAME])
    api_client.post("/v1/auth/web/logout/")

    # Le refresh blacklisté doit être rejeté par verify.
    response = api_client.post("/v1/auth/token/verify/", {"token": refresh_str}, format="json")
    assert response.status_code == 401


@pytest.mark.django_db
def test_token_verify_access_before_revocation_returns_200(api_client, user):
    """Un access émis AVANT revoke_all_sessions → 200 sur verify (comportement
    actuel documenté).

    Incohérence connue : TokenVerifySerializer ne vérifie pas sessions_invalidated_at
    (cette vérification vit dans JWTCookieAuthentication, pas dans le serializer).
    Le résultat est que verify renvoie 200 pour un access révoqué alors que les
    endpoints protégés renvoient 401. Ce test fige le comportement actuel pour
    détecter tout changement involontaire.

    La vérification croisée (endpoint protégé → 401) nécessite de positionner
    la borne sessions_invalidated_at dans le futur (+2s) pour garantir iat < borne,
    même quand token et révocation tombent dans la même seconde.
    """
    from datetime import timedelta as td

    from django.core.cache import cache as django_cache
    from django.utils import timezone
    from users.auth.sessions import _CACHE_KEY
    from users.models import UserSecurity

    refresh = RefreshToken.for_user(user)
    access_str = str(refresh.access_token)

    # Positionner la borne dans le futur (+2s) pour garantir iat < revoked_ts,
    # même si token et révocation sont dans la même seconde (pattern identique
    # à test_session_revocation.py).
    future = timezone.now() + td(seconds=2)
    UserSecurity.objects.update_or_create(user=user, defaults={"sessions_invalidated_at": future})
    django_cache.set(_CACHE_KEY.format(uid=user.pk), future.timestamp(), timeout=1200)

    # verify renvoie 200 car il ne connaît pas la borne sessions_invalidated_at.
    response = api_client.post("/v1/auth/token/verify/", {"token": access_str}, format="json")
    assert response.status_code == 200, (
        "Comportement actuel documenté : verify ne vérifie pas sessions_invalidated_at. "
        "Si ce test casse, la logique a été corrigée — mettre à jour le test."
    )

    # Vérification croisée : le même access est rejeté par un endpoint protégé.
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_str}")
    me_response = api_client.get("/v1/me/")
    assert me_response.status_code == 401, (
        "L'access révoqué doit être rejeté par les endpoints protégés (sessions_invalidated_at)"
    )


@pytest.mark.django_db
def test_token_verify_expired_access_returns_401(api_client, user):
    """Un access expiré (exp dans le passé) → 401 sur verify."""
    refresh = RefreshToken.for_user(user)
    access = refresh.access_token
    access.set_exp(lifetime=timedelta(seconds=-1))

    response = api_client.post("/v1/auth/token/verify/", {"token": str(access)}, format="json")
    assert response.status_code == 401


@pytest.mark.django_db
def test_token_verify_missing_token_returns_400(api_client, user):
    """Appel sans le champ token → 400 (validation DRF)."""
    response = api_client.post("/v1/auth/token/verify/", {}, format="json")
    assert response.status_code == 400
