"""Jeton éphémère « 2FA pending » entre l'étape mot de passe et l'étape TOTP.

Un login (web ou Bearer) dont le couple username/password est valide mais dont
le compte a la 2FA active N'ÉMET AUCUN token : il retourne ce jeton signé
(`django.core.signing`, sans état, TTL court) qui ne donne accès qu'à UNE
chose — l'endpoint de complétion `/v1/auth/2fa/login/`.

Brute-force du code TOTP : le throttle par-username ne s'applique pas ici
(pas d'username dans le body), donc un plafond d'essais est porté par un
compteur cache keyé sur l'uid du jeton (5 essais puis invalidation : il faut
re-prouver le mot de passe).
"""

from django.conf import settings
from django.core import signing
from django.core.cache import cache

_SALT = "users.2fa-pending"
_ATTEMPTS_KEY = "2fa-pending-attempts:{uid}"


def issue_pending_token(user) -> str:
    # Reset du compteur d'essais : un nouveau login (mot de passe re-prouvé)
    # rouvre le droit aux 5 essais.
    cache.delete(_ATTEMPTS_KEY.format(uid=user.pk))
    return signing.dumps({"uid": user.pk, "purpose": "2fa"}, salt=_SALT)


def read_pending_token(token: str) -> int:
    """Retourne l'uid si le jeton est valide et non expiré.

    Lève `signing.BadSignature` / `signing.SignatureExpired` sinon.
    """
    data = signing.loads(token, salt=_SALT, max_age=settings.TWO_FACTOR_PENDING_TTL_SECONDS)
    if data.get("purpose") != "2fa":
        raise signing.BadSignature("purpose mismatch")
    return int(data["uid"])


def register_attempt(uid: int) -> bool:
    """Compte un essai de code pour ce login pending. False = plafond dépassé.

    TTL aligné sur celui du jeton : le compteur meurt avec lui.
    """
    key = _ATTEMPTS_KEY.format(uid=uid)
    ttl = settings.TWO_FACTOR_PENDING_TTL_SECONDS
    try:
        attempts = cache.incr(key)
    except ValueError:
        cache.add(key, 1, timeout=ttl)
        attempts = 1
    return attempts <= settings.TWO_FACTOR_MAX_ATTEMPTS
