"""Révocation des sessions d'un utilisateur (reset / changement de mot de passe).

Deux mécanismes complémentaires :
1. **Blacklist des refresh** (SimpleJWT token_blacklist) — empêche tout
   rafraîchissement futur (même pattern que la suppression de compte,
   cf. users/views.py).
2. **Borne `sessions_invalidated_at`** (UserSecurity) — les access tokens déjà
   émis restent sinon valides jusqu'à 15 min ; l'authentification
   (users/auth/cookie_auth.py) rejette tout access dont l'`iat` est antérieur
   à cette borne → révocation effective immédiate. La borne est mise en cache
   (lecture par requête = 1 GET Redis, pas de query DB sur le chemin chaud).
"""

from django.core.cache import cache
from django.utils import timezone
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from users.models import UserSecurity

_CACHE_KEY = "sessions-invalidated-at:{uid}"
# Aligné sur la durée de vie max d'un access token (15 min) + marge : au-delà,
# plus aucun access antérieur à la borne ne peut être encore en circulation.
_CACHE_TTL = 60 * 20


def revoke_all_sessions(user) -> None:
    now = timezone.now()
    for outstanding in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=outstanding)
    UserSecurity.objects.update_or_create(user=user, defaults={"sessions_invalidated_at": now})
    cache.set(_CACHE_KEY.format(uid=user.pk), now.timestamp(), timeout=_CACHE_TTL)


def sessions_invalidated_ts(user_id: int) -> float | None:
    """Timestamp de la dernière révocation, ou None. Cache-first.

    Le sentinel 0.0 encode « pas de révocation » en cache (None = miss).
    """
    key = _CACHE_KEY.format(uid=user_id)
    cached = cache.get(key)
    if cached is not None:
        return cached or None
    row = (
        UserSecurity.objects.filter(user_id=user_id)
        .values_list("sessions_invalidated_at", flat=True)
        .first()
    )
    ts = row.timestamp() if row else 0.0
    cache.set(key, ts, timeout=_CACHE_TTL)
    return ts or None
