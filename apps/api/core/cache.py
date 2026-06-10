"""Primitives de cache génériques et résilientes, partagées par toutes les apps.

Montées dans `core` (couche transverse) plutôt que dans `catalogs` : ainsi
`legal`, `streaming`, etc. n'ont plus à dépendre de `catalogs` pour la couche
best-effort (rangement des frontières — même logique que `core/models.py`).
Les clés et helpers MÉTIER restent dans le `cache.py` de chaque app.

Philosophie : le cache est BEST-EFFORT. Une panne du backend (Redis down,
timeout, socket) ne doit jamais faire échouer une requête ni un `save()` —
les signaux d'invalidation tournent dans le path `post_save`, donc une
exception propagée rendrait toute écriture impossible pendant une coupure
Redis (app entière HS).
"""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from typing import Any

from django.core.cache import cache
from redis.exceptions import RedisError

logger = logging.getLogger(__name__)

# Exceptions levées quand le backend de cache (Redis) est injoignable. On les
# capture précisément au lieu d'un `except Exception` fourre-tout qui masquerait
# des bugs (KeyError, TypeError…) :
#   - RedisError : base de toutes les erreurs client django-redis / redis-py
#     (dont ConnectionError, TimeoutError côté redis) ;
#   - OSError    : erreurs socket bas niveau, et surclasse des builtins
#     ConnectionError / TimeoutError (ce que lèvent les tests "backend down").
CACHE_BACKEND_ERRORS = (RedisError, OSError)


def safe_cache_get(key: str) -> Any:
    """`cache.get()` qui ne propage pas une panne du backend (Redis down,
    timeout, etc.). Le cache est best-effort : on retourne None comme si
    c'était un miss et le caller fallback sur la DB."""
    try:
        return cache.get(key)
    except CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.get(%s) failed: %s", key, exc)
        return None


def safe_cache_set(key: str, value: Any, *, timeout: int | None = None) -> None:
    """`cache.set()` qui ne propage pas une panne du backend.
    Cf. `safe_cache_get` pour la rationale."""
    try:
        cache.set(key, value, timeout=timeout)
    except CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.set(%s) failed: %s", key, exc)


def safe_cache_delete(key: str) -> None:
    try:
        cache.delete(key)
    except CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.delete(%s) failed: %s", key, exc)


def safe_cache_add(key: str, value: Any, *, timeout: int | None) -> bool:
    """`cache.add()` (set-if-absent, atomique côté Redis) résilient au backend.

    Retourne True si la clé a été posée (on a gagné le verrou), False sinon
    (clé déjà présente OU backend HS). En cas de panne Redis, retourner False
    fait fallback chaque appelant sur un recompute direct : pas de stampede
    évité mais comportement correct (jamais de valeur manquante)."""
    try:
        return bool(cache.add(key, value, timeout))
    except CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.add(%s) failed: %s", key, exc)
        return False


def invalidate_cache_prefix(prefix: str) -> None:
    """Purge toutes les clés `<prefix>*` du cache, best-effort.

    Utilise `delete_pattern` (spécifique django-redis). Avec LocMemCache
    (tests) on tombe back sur `cache.clear()` qui purge tout le cache —
    acceptable en tests, et la suppression scoped n'est de toute façon pas
    critique en mode local.

    ⚠ `delete_pattern` = SCAN O(keyspace) côté Redis : à réserver aux
    invalidations RARES (édition admin…). Pour un namespace invalidé à chaque
    écriture, préférer `get_cache_version` / `bump_cache_version` (O(1))."""
    try:
        if hasattr(cache, "delete_pattern"):
            cache.delete_pattern(f"{prefix}*")
        else:  # pragma: no cover — fallback test/LocMem
            cache.clear()
    except CACHE_BACKEND_ERRORS as exc:
        logger.warning("invalidate_cache_prefix(%s) failed: %s", prefix, exc)


# ---------------------------------------------------------------------------
# Invalidation par compteur de version — O(1), zéro SCAN.
#
# Principe : la version courante d'un namespace est incluse dans la COMPOSITION
# des clés du namespace (ex: `etag:list:v3:GameViewSet:…`). Bumper la version
# (un INCR Redis) rend d'un coup toutes les clés de l'ancienne version
# inaccessibles — équivalent fonctionnel d'un `delete_pattern` sans parcourir
# le keyspace. Les clés orphelines expirent par leur TTL : ne versionner que
# des namespaces dont les entrées ont un timeout fini.
# ---------------------------------------------------------------------------


def get_cache_version(version_key: str) -> int:
    """Version courante d'un namespace (0 si jamais bumpée ou backend HS).

    Une clé de version absente/évincée retombe sur 0 : au pire les lecteurs
    recomposent des clés "v0" → miss → recompute depuis la DB (source de
    vérité). Jamais de valeur stale, juste un memo perdu."""
    value = safe_cache_get(version_key)
    return value if isinstance(value, int) else 0


def bump_cache_version(version_key: str) -> None:
    """Incrémente la version d'un namespace — invalide toutes ses clés en O(1).

    La clé de version est posée SANS TTL (timeout=None) : elle ne doit pas
    expirer sous les entrées qu'elle versionne. Best-effort : panne backend
    loggée, jamais propagée (ce code tourne dans le path `post_save`)."""
    try:
        cache.incr(version_key)
        return
    except ValueError:
        # Clé absente : première invalidation, ou backend reparti à vide.
        pass
    except CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.incr(%s) failed: %s", version_key, exc)
        return
    # `add` atomique : si un concurrent vient de poser la clé entre-temps, on
    # retombe sur un incr pour ne pas perdre notre bump.
    if not safe_cache_add(version_key, 1, timeout=None):
        try:
            cache.incr(version_key)
        except (ValueError, *CACHE_BACKEND_ERRORS) as exc:
            logger.warning("bump_cache_version(%s) failed: %s", version_key, exc)


# ---------------------------------------------------------------------------
# Verrou anti-stampede.
# ---------------------------------------------------------------------------

# Paramètres du verrou (cf. cached_or_compute_with_lock).
_STAMPEDE_LOCK_TTL = 30  # s — sécurité si le gagnant meurt avant de set la valeur
_STAMPEDE_WAIT_TOTAL = 3.0  # s — budget max d'attente côté perdants du verrou
_STAMPEDE_WAIT_STEP = 0.05  # s — granularité du polling cache


def cached_or_compute_with_lock(
    cache_key: str,
    compute: Callable[[], Any],
    *,
    ttl: int,
    lock_key: str | None = None,
) -> Any:
    """Lit `cache_key` ; sur miss, un seul appelant recompute (verrou Redis court).

    Protège contre le cache stampede : après invalidation d'une valeur chère à
    recalculer (sitemap 9 queries plein-table, year_range Min/Max), N requêtes
    concurrentes recalculeraient toutes en même temps. Ici le gagnant du verrou
    (`cache.add`, atomique) recompute et set la valeur ; les perdants attendent
    brièvement puis relisent le cache.

    Garantie de correction : si l'attente expire (gagnant lent / Redis HS), le
    perdant recompute lui-même → jamais de valeur manquante, au pire un calcul
    redondant ponctuel.
    """
    cached = safe_cache_get(cache_key)
    if cached is not None:
        return cached

    lock_key = lock_key or f"{cache_key}:lock"
    if safe_cache_add(lock_key, "1", timeout=_STAMPEDE_LOCK_TTL):
        try:
            value = compute()
            safe_cache_set(cache_key, value, timeout=ttl)
            return value
        finally:
            safe_cache_delete(lock_key)

    # Perdant du verrou : on attend que le gagnant publie la valeur, en relisant
    # le cache. Budget d'attente borné → on ne bloque jamais indéfiniment.
    deadline = time.monotonic() + _STAMPEDE_WAIT_TOTAL
    while time.monotonic() < deadline:
        time.sleep(_STAMPEDE_WAIT_STEP)
        cached = safe_cache_get(cache_key)
        if cached is not None:
            return cached
    # Timeout : le gagnant n'a pas (encore) publié → on recompute soi-même.
    return compute()
