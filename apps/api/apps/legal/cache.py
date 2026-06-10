"""Clés du cache best-effort du contenu légal rendu (par `key`), invalidé par signaux.

Les primitives résilientes (get/set best-effort, purge par préfixe) vivent dans
`core.cache` : une panne Redis ne doit jamais faire échouer une requête ni un
`save()` admin (le path post_save invalide le cache). Ici ne restent que les
clés et l'invalidation métier.
"""

from core.cache import invalidate_cache_prefix

LEGAL_DOC_CACHE_PREFIX = "legal:doc:"
LEGAL_DOC_TTL = 3600  # 1h — invalidé immédiatement par signal sur édition admin.


def doc_cache_key(key: str) -> str:
    return f"{LEGAL_DOC_CACHE_PREFIX}{key}"


def invalidate_legal_cache() -> None:
    """Purge tout le cache des documents légaux.

    Les variables impactent TOUS les documents → on purge tout le préfixe
    (ou `cache.clear()` en fallback LocMem/tests). Le `delete_pattern` (SCAN)
    reste acceptable ici : éditions admin rares, 4 documents."""
    invalidate_cache_prefix(LEGAL_DOC_CACHE_PREFIX)
