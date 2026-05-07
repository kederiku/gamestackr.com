"""Tests des caches app-level sur les endpoints lourds.

Vérifie :
- year_range : 2e hit ne touche pas la DB.
- sitemap : 2e hit ne refait pas les 3 cursors.
- Invalidation par signal (post_save Game, post_save Tag).
"""

import pytest
from catalogs.cache import (
    GAME_YEAR_RANGE_CACHE_KEY,
    SITEMAP_CACHE_KEY,
    invalidate_sitemap_cache,
    invalidate_year_range_cache,
)
from catalogs.models import Game, Tag
from django.core.cache import cache
from django.db import connection
from django.test.utils import CaptureQueriesContext


@pytest.fixture(autouse=True)
def _clear_app_caches():
    cache.delete(GAME_YEAR_RANGE_CACHE_KEY)
    cache.delete(SITEMAP_CACHE_KEY)
    yield
    cache.delete(GAME_YEAR_RANGE_CACHE_KEY)
    cache.delete(SITEMAP_CACHE_KEY)


@pytest.mark.django_db
def test_year_range_second_hit_uses_cache(api_client):
    Game.objects.create(name="A", first_release_year=2010)
    Game.objects.create(name="B", first_release_year=2024)

    # 1er hit : 1 query MIN/MAX.
    with CaptureQueriesContext(connection) as ctx1:
        r1 = api_client.get("/v1/games/year-range/")
    assert r1.status_code == 200
    assert r1.json() == {"min": 2010, "max": 2024}
    assert any("MIN" in q["sql"].upper() for q in ctx1.captured_queries)

    # 2e hit : 0 query MIN/MAX (cache hit).
    with CaptureQueriesContext(connection) as ctx2:
        r2 = api_client.get("/v1/games/year-range/")
    assert r2.status_code == 200
    assert r2.json() == r1.json()
    assert not any("MIN" in q["sql"].upper() for q in ctx2.captured_queries)


@pytest.mark.django_db
def test_year_range_invalidated_on_game_save(api_client):
    Game.objects.create(name="A", first_release_year=2010)
    api_client.get("/v1/games/year-range/")  # populate cache
    assert cache.get(GAME_YEAR_RANGE_CACHE_KEY) is not None

    # Création d'un game → signal post_save Game → cache vidé.
    Game.objects.create(name="C", first_release_year=1990)
    assert cache.get(GAME_YEAR_RANGE_CACHE_KEY) is None


@pytest.mark.django_db
def test_sitemap_second_hit_uses_cache(api_client, game_witcher_3):
    # 1er hit : iterators sur Game/Creator/Tag.
    with CaptureQueriesContext(connection) as ctx1:
        r1 = api_client.get("/sitemap.xml")
    assert r1.status_code == 200
    assert r1.content.startswith(b'<?xml')
    queries_first = len(ctx1.captured_queries)
    assert queries_first >= 3  # au moins Game + Creator + Tag

    # 2e hit : 0 query (cache hit).
    with CaptureQueriesContext(connection) as ctx2:
        r2 = api_client.get("/sitemap.xml")
    assert r2.status_code == 200
    assert r2.content == r1.content
    assert len(ctx2.captured_queries) == 0


@pytest.mark.django_db
def test_sitemap_invalidated_on_catalog_change(api_client, game_witcher_3):
    api_client.get("/sitemap.xml")
    assert cache.get(SITEMAP_CACHE_KEY) is not None

    # Création d'un Tag → signal catch sender app_label="catalogs" → invalidation.
    Tag.objects.create(name="Action")
    assert cache.get(SITEMAP_CACHE_KEY) is None


@pytest.mark.django_db
def test_explicit_invalidation_helpers():
    cache.set(GAME_YEAR_RANGE_CACHE_KEY, {"min": 1, "max": 2}, 60)
    cache.set(SITEMAP_CACHE_KEY, "<xml/>", 60)
    invalidate_year_range_cache()
    invalidate_sitemap_cache()
    assert cache.get(GAME_YEAR_RANGE_CACHE_KEY) is None
    assert cache.get(SITEMAP_CACHE_KEY) is None


@pytest.mark.django_db
def test_country_change_invalidates_region_groups_cache():
    """Country save/delete doit purger `region_groups:by_hash` (cascade M2M)."""
    from catalogs.cache import REGION_GROUPS_CACHE_KEY
    from catalogs.models import Country

    cache.set(REGION_GROUPS_CACHE_KEY, {"DE-FR": 1}, 3600)
    Country.objects.get_or_create(
        code="ZZ", defaults={"name": "Zanzibar", "macro_region": "AFRICA"}
    )
    assert cache.get(REGION_GROUPS_CACHE_KEY) is None
