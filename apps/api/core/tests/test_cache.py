"""Tests des primitives génériques de `core.cache`.

- Verrou anti-stampede `cached_or_compute_with_lock` (utilisé par sitemap,
  year_range, trending).
- Compteurs de version `get_cache_version` / `bump_cache_version` (invalidation
  O(1) des namespaces ETag liste + sitemap).
- Résilience backend : une panne Redis ne doit jamais propager d'exception.
"""

from django.core.cache import cache

from core import cache as cache_mod
from core.cache import bump_cache_version, cached_or_compute_with_lock, get_cache_version

# ---------------------------------------------------------------------------
# Anti-stampede : cached_or_compute_with_lock
# ---------------------------------------------------------------------------


def test_cached_or_compute_with_lock_computes_and_caches():
    cache.clear()
    calls = {"n": 0}

    def compute():
        calls["n"] += 1
        return "value-1"

    key = "test:stampede:basic"
    # 1er appel : miss → recompute. 2e appel : hit cache → pas de recompute.
    assert cached_or_compute_with_lock(key, compute, ttl=60) == "value-1"
    assert cached_or_compute_with_lock(key, compute, ttl=60) == "value-1"
    assert calls["n"] == 1


def test_cached_or_compute_with_lock_loser_reads_winner_value(monkeypatch):
    """Quand le verrou est déjà tenu (gagnant en cours) et que la valeur est
    publiée, le perdant la relit sans recomputer lui-même."""
    cache.clear()
    key = "test:stampede:loser"
    # Simule un gagnant : verrou pris + valeur déjà publiée par lui.
    cache.add(f"{key}:lock", "1", 30)
    cache.set(key, "winner-value", 60)

    # Polling immédiat → pas d'attente réelle (la valeur est déjà là).
    monkeypatch.setattr(cache_mod.time, "sleep", lambda _s: None)

    def compute():  # ne doit jamais être appelé : la valeur est publiée.
        raise AssertionError("le perdant ne doit pas recomputer")

    assert cached_or_compute_with_lock(key, compute, ttl=60) == "winner-value"


def test_cached_or_compute_with_lock_loser_falls_back_on_timeout(monkeypatch):
    """Si le gagnant ne publie jamais (mort / Redis HS), le perdant finit par
    recomputer lui-même : jamais de valeur manquante."""
    cache.clear()
    key = "test:stampede:timeout"
    # Verrou tenu mais aucune valeur ne sera jamais publiée.
    cache.add(f"{key}:lock", "1", 30)

    monkeypatch.setattr(cache_mod.time, "sleep", lambda _s: None)
    # Réduit le budget d'attente pour ne pas ralentir le test.
    monkeypatch.setattr(cache_mod, "_STAMPEDE_WAIT_TOTAL", 0.01)

    assert cached_or_compute_with_lock(key, lambda: "fallback", ttl=60) == "fallback"


# ---------------------------------------------------------------------------
# Compteurs de version (invalidation O(1) par namespace)
# ---------------------------------------------------------------------------


def test_get_cache_version_defaults_to_zero():
    cache.clear()
    assert get_cache_version("test:version:absent") == 0


def test_bump_cache_version_increments():
    cache.clear()
    key = "test:version:bump"
    bump_cache_version(key)  # clé absente → posée à 1
    assert get_cache_version(key) == 1
    bump_cache_version(key)  # clé présente → incr
    bump_cache_version(key)
    assert get_cache_version(key) == 3


def test_bump_cache_version_survives_backend_down(monkeypatch):
    """Une panne Redis pendant un bump (path post_save) ne doit pas propager —
    sinon tout save() de modèle catalogs/streaming planterait."""
    cache.clear()

    def boom(*args, **kwargs):
        raise ConnectionError("simulated redis down")

    monkeypatch.setattr(cache, "incr", boom)
    monkeypatch.setattr(cache, "add", boom)
    bump_cache_version("test:version:down")  # ne doit pas lever
    monkeypatch.setattr(cache, "get", boom)
    assert get_cache_version("test:version:down") == 0  # fallback version 0
