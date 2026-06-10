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
    invalidate_sitemap_cache,
    invalidate_year_range_cache,
    sitemap_cache_key,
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
    _safe_delete(sitemap_cache_key("index"))
    yield
    _safe_delete(GAME_YEAR_RANGE_CACHE_KEY)
    _safe_delete(sitemap_cache_key("index"))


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
    assert cache.get(sitemap_cache_key("index")) is not None

    # Création d'un Tag → receiver enregistré sur le sender catalogs → bump de
    # la version sitemap → toutes les clés `sitemap:*` (index + enfants)
    # deviennent inaccessibles d'un coup.
    Tag.objects.create(name="Action")
    assert cache.get(sitemap_cache_key("index")) is None


@pytest.mark.django_db
def test_explicit_invalidation_helpers():
    cache.set(GAME_YEAR_RANGE_CACHE_KEY, {"min": 1, "max": 2}, 60)
    cache.set(sitemap_cache_key("index"), "<xml/>", 60)
    cache.set(sitemap_cache_key("videos:1"), "<xml/>", 60)  # un enfant paginé
    invalidate_year_range_cache()
    invalidate_sitemap_cache()
    assert cache.get(GAME_YEAR_RANGE_CACHE_KEY) is None
    # Bump de version → les clés recomposées pointent ailleurs (invalidation en bloc).
    assert cache.get(sitemap_cache_key("index")) is None
    assert cache.get(sitemap_cache_key("videos:1")) is None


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
    from catalogs.cache import list_etag_cache_key

    for i in range(25):  # > page_size (20) → 2 pages cursor
        Game.objects.create(name=f"Game {i:02d}", first_release_year=2000 + i)

    cache.clear()
    # Clé déterministe attendue : pagination strippée → seul `year_min` reste.
    # (Aucune écriture entre les requêtes → la version du namespace est stable.)
    shared_key = list_etag_cache_key("GameViewSet", "year_min=2000")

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
    assert cache.get(list_etag_cache_key("GameViewSet", "year_min=2010")) is not None


@pytest.mark.django_db
def test_save_doesnt_break_when_cache_backend_is_down(monkeypatch, game_witcher_3):
    """Régression : si Redis est down, un save() sur un modèle catalogs/streaming
    ne doit PAS faire planter l'app. Sans les wrappers best-effort de
    `core.cache`, le signal `post_save` propagerait l'exception et rendrait
    toute l'app HS pendant une coupure Redis.

    On simule la panne en patchant les opérations cache utilisées par
    l'invalidation (`incr`/`add` pour les bumps de version, `delete` pour les
    invalidations ciblées) pour qu'elles raise une `ConnectionError` —
    comportement réel quand Redis est arrêté."""
    from catalogs.models import Genre
    from django.core.cache import cache as default_cache

    def boom(*args, **kwargs):
        raise ConnectionError("simulated redis down")

    monkeypatch.setattr(default_cache, "delete", boom)
    monkeypatch.setattr(default_cache, "incr", boom)
    monkeypatch.setattr(default_cache, "add", boom)

    # Un save() doit passer même avec Redis HS — best-effort sur l'invalidation.
    Genre.objects.create(name="Test Resilience")  # déclenche post_save signal


# ---------------------------------------------------------------------------
# Receivers d'invalidation enregistrés PAR SENDER (catalogs/streaming) +
# suspension pendant les imports en lot (seed).
# ---------------------------------------------------------------------------


@pytest.mark.django_db
def test_streaming_write_bumps_etag_and_sitemap_versions():
    """Les modèles streaming sont couverts par l'enregistrement par-sender."""
    from catalogs.cache import ETAG_LIST_VERSION_KEY, SITEMAP_VERSION_KEY
    from streaming.models import Creator

    from core.cache import get_cache_version

    cache.clear()
    Creator.objects.create(name="Test Creator", channel_url="https://youtube.com/@test")
    assert get_cache_version(ETAG_LIST_VERSION_KEY) >= 1
    assert get_cache_version(SITEMAP_VERSION_KEY) >= 1


@pytest.mark.django_db
def test_non_catalog_write_does_not_bump_versions():
    """Une écriture hors catalogs/streaming (ex: legal) ne dispatch plus le
    receiver d'invalidation : zéro bump de version (avant : dispatch global
    sur CHAQUE post_save du projet, filtré en Python après coup)."""
    from catalogs.cache import ETAG_LIST_VERSION_KEY, SITEMAP_VERSION_KEY
    from legal.models import LegalVariable

    from core.cache import get_cache_version

    cache.clear()
    LegalVariable.objects.create(key="test_key", label="Test", value="test")
    assert get_cache_version(ETAG_LIST_VERSION_KEY) == 0
    assert get_cache_version(SITEMAP_VERSION_KEY) == 0


@pytest.mark.django_db
def test_suspend_catalog_cache_invalidation_bumps_once():
    """Pendant un import en lot (seed), les invalidations sont suspendues puis
    déclenchées UNE seule fois à la sortie du bloc."""
    from catalogs.cache import ETAG_LIST_VERSION_KEY, SITEMAP_VERSION_KEY
    from catalogs.signals import suspend_catalog_cache_invalidation

    from core.cache import get_cache_version

    cache.clear()
    with suspend_catalog_cache_invalidation():
        Game.objects.create(name="Batch Game A")
        Game.objects.create(name="Batch Game B")
        # Aucun bump pendant le bloc.
        assert get_cache_version(ETAG_LIST_VERSION_KEY) == 0
        assert get_cache_version(SITEMAP_VERSION_KEY) == 0
    # Un seul bump à la sortie, malgré N écritures.
    assert get_cache_version(ETAG_LIST_VERSION_KEY) == 1
    assert get_cache_version(SITEMAP_VERSION_KEY) == 1


@pytest.mark.django_db
def test_suspend_catalog_cache_invalidation_skips_bump_without_writes():
    """Bloc suspendu sans écriture catalogs/streaming → aucune invalidation."""
    from catalogs.cache import ETAG_LIST_VERSION_KEY
    from catalogs.signals import suspend_catalog_cache_invalidation

    from core.cache import get_cache_version

    cache.clear()
    with suspend_catalog_cache_invalidation():
        pass
    assert get_cache_version(ETAG_LIST_VERSION_KEY) == 0
