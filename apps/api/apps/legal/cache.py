"""Cache best-effort du contenu légal rendu (par `key`), invalidé par signaux.

Même philosophie que `apps/catalogs/cache.py` : une panne Redis ne doit jamais
faire échouer une requête ni un `save()` admin (le path post_save invalide le
cache). On capture précisément les erreurs backend.
"""

import logging
from typing import Any

from django.core.cache import cache
from redis.exceptions import RedisError

logger = logging.getLogger(__name__)

_CACHE_BACKEND_ERRORS = (RedisError, OSError)

LEGAL_DOC_CACHE_PREFIX = "legal:doc:"
LEGAL_DOC_TTL = 3600  # 1h — invalidé immédiatement par signal sur édition admin.


def doc_cache_key(key: str) -> str:
    return f"{LEGAL_DOC_CACHE_PREFIX}{key}"


def cache_get(key: str) -> Any:
    try:
        return cache.get(key)
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("legal cache.get(%s) failed: %s", key, exc)
        return None


def cache_set(key: str, value: Any, *, timeout: int | None = None) -> None:
    try:
        cache.set(key, value, timeout=timeout)
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("legal cache.set(%s) failed: %s", key, exc)


def invalidate_legal_cache() -> None:
    """Purge tout le cache des documents légaux.

    Les variables impactent TOUS les documents → on purge tout le préfixe
    (ou `cache.clear()` en fallback LocMem/tests)."""
    try:
        if hasattr(cache, "delete_pattern"):
            cache.delete_pattern(f"{LEGAL_DOC_CACHE_PREFIX}*")
        else:  # pragma: no cover — fallback test/LocMem
            cache.clear()
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("invalidate_legal_cache failed: %s", exc)
