"""Tests des caches app-level sur les endpoints lourds.

Vérifie :
- year_range : 2e hit ne touche pas la DB.
- sitemap : 2e hit ne refait pas les 3 cursors.
- Invalidation par signal (post_save Game, post_save Tag).
"""

import contextlib

import pytest
from catalogs.cache import (
    GAME_YEAR_RANGE_CACHE_KEY,
    SITEMAP_INDEX_KEY,
    invalidate_sitemap_cache,
    invalidate_year_range_cache,
)
from catalogs.models import Game, Tag
from django.core.cache import cache
from django.db import connection
from django.test.utils import CaptureQueriesContext


@pytest.fixture(autouse=True)
def _clear_app_caches():
    # try/except : un test peut patcher `cache.delete` pour simuler une
    # panne Redis (cf. test_save_doesnt_break_when_cache_backend_is_down).
    # Le teardown ne doit pas exploser à cause du patch encore actif.
    def _safe_delete(key):
        with contextlib.suppress(Exception):
            cache.delete(key)

    _safe_delete(GAME_YEAR_RANGE_CACHE_KEY)
    _safe_delete(SITEMAP_INDEX_KEY)
    yield
    _safe_delete(GAME_YEAR_RANGE_CACHE_KEY)
    _safe_delete(SITEMAP_INDEX_KEY)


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
def test_sitemap_index_second_hit_uses_cache(api_client, game_witcher_3):
    # 1er hit : COUNT/MAX par section pour construire l'index.
    with CaptureQueriesContext(connection) as ctx1:
        r1 = api_client.get("/sitemap.xml")
    assert r1.status_code == 200
    assert r1.content.startswith(b"<?xml")
    queries_first = len(ctx1.captured_queries)
    assert queries_first >= 3  # plusieurs COUNT par section

    # 2e hit : 0 query (cache hit sur l'index rendu).
    with CaptureQueriesContext(connection) as ctx2:
        r2 = api_client.get("/sitemap.xml")
    assert r2.status_code == 200
    assert r2.content == r1.content
    assert len(ctx2.captured_queries) == 0


@pytest.mark.django_db
def test_sitemap_invalidated_on_catalog_change(api_client, game_witcher_3):
    api_client.get("/sitemap.xml")
    assert cache.get(SITEMAP_INDEX_KEY) is not None

    # Création d'un Tag → signal catch sender app_label="catalogs" → invalidation
    # en bloc du préfixe `sitemap:*` (index + enfants).
    Tag.objects.create(name="Action")
    assert cache.get(SITEMAP_INDEX_KEY) is None


@pytest.mark.django_db
def test_explicit_invalidation_helpers():
    cache.set(GAME_YEAR_RANGE_CACHE_KEY, {"min": 1, "max": 2}, 60)
    cache.set(SITEMAP_INDEX_KEY, "<xml/>", 60)
    cache.set("sitemap:videos:1", "<xml/>", 60)  # un enfant paginé
    invalidate_year_range_cache()
    invalidate_sitemap_cache()
    assert cache.get(GAME_YEAR_RANGE_CACHE_KEY) is None
    assert cache.get(SITEMAP_INDEX_KEY) is None
    assert cache.get("sitemap:videos:1") is None  # purge en bloc du préfixe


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


def test_filter_query_for_cache_key_strips_pagination():
    """K4 : la clé de cache `last_updated` exclut cursor/page/page_size mais
    garde les params de filtre, et est stable quel que soit l'ordre des paires."""
    from catalogs.cache import _filter_query_for_cache_key

    # Pagination retirée, filtres conservés.
    assert _filter_query_for_cache_key("genre=1&cursor=abc123") == "genre=1"
    assert _filter_query_for_cache_key("page=3&page_size=20&platform=2") == "platform=2"
    # Toutes pages d'un même filtre → même clé.
    assert _filter_query_for_cache_key("genre=1&cursor=p2") == _filter_query_for_cache_key(
        "genre=1&cursor=p9"
    )
    # Ordre des params indifférent (tri stable).
    assert _filter_query_for_cache_key("genre=1&platform=2") == _filter_query_for_cache_key(
        "platform=2&genre=1"
    )
    # Filtres différents → clés différentes.
    assert _filter_query_for_cache_key("genre=1") != _filter_query_for_cache_key("genre=2")


@pytest.mark.django_db
def test_list_last_updated_cache_shared_across_pages(api_client):
    """K4 : deux pages du même filtre écrivent la MÊME entrée `etag:list:*`
    (avant le fix, le cursor était dans la clé → une entrée par page)."""
    from catalogs.cache import ETAG_LIST_KEY_PREFIX

    for i in range(25):  # > page_size (20) → 2 pages cursor
        Game.objects.create(name=f"Game {i:02d}", first_release_year=2000 + i)

    cache.clear()
    # Clé déterministe attendue : pagination strippée → seul `year_min` reste.
    shared_key = f"{ETAG_LIST_KEY_PREFIX}GameViewSet:year_min=2000"

    r1 = api_client.get("/v1/games/?year_min=2000")
    assert r1.status_code == 200
    cursor = r1.json().get("next")
    assert cursor, "il faut une 2e page pour ce test"
    # La page 1 a peuplé l'entrée partagée (clé sans cursor).
    assert cache.get(shared_key) is not None

    # La page 2 (cursor différent) lit/écrit la MÊME clé : aucune clé "cursor".
    r2 = api_client.get(cursor)
    assert r2.status_code == 200
    assert cache.get(shared_key) is not None

    # Un filtre DIFFÉRENT crée bien une entrée distincte.
    api_client.get("/v1/games/?year_min=2010")
    assert cache.get(f"{ETAG_LIST_KEY_PREFIX}GameViewSet:year_min=2010") is not None


@pytest.mark.django_db
def test_save_doesnt_break_when_cache_backend_is_down(monkeypatch, game_witcher_3):
    """Régression : si Redis est down (`cache.delete_pattern` raise), un save()
    sur un modèle catalogs/streaming ne doit PAS faire planter l'app. Sans le
    wrapper `_safe_cache_*`, le signal `post_save` propagerait l'exception et
    rendrait toute l'app HS pendant une coupure Redis.

    On simule la panne en patchant `cache.delete_pattern` pour qu'elle raise
    une `ConnectionError` — comportement réel quand Redis est arrêté."""
    from catalogs.models import Genre
    from django.core.cache import cache as default_cache

    def boom(*args, **kwargs):
        raise ConnectionError("simulated redis down")

    # LocMemCache n'a pas `delete_pattern` → on patch `delete` qui est appelé
    # via `_safe_cache_delete` pour les autres invalidations. Pour le pattern
    # delete, on patch aussi sur le cache directement.
    monkeypatch.setattr(default_cache, "delete", boom)
    if hasattr(default_cache, "delete_pattern"):
        monkeypatch.setattr(default_cache, "delete_pattern", boom)
    else:
        # LocMem n'a pas delete_pattern donc on tombe sur cache.clear() en
        # fallback dans `invalidate_list_etag_cache` — patch clear aussi.
        monkeypatch.setattr(default_cache, "clear", boom)

    # Un save() doit passer même avec Redis HS — best-effort sur l'invalidation.
    Genre.objects.create(name="Test Resilience")  # déclenche post_save signal
