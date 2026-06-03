"""Vérifie ETag + Cache-Control sur les endpoints catalog.

`ConditionalGetMiddleware` est dans le pipeline → on doit voir un 304 lorsqu'on
renvoie l'ETag dans `If-None-Match`.
"""

import pytest


@pytest.mark.django_db
def test_taxonomies_set_etag_and_cache_control(api_client, genre_rpg, genre_action):
    response = api_client.get("/v1/genres/")
    assert response.status_code == 200
    etag = response["ETag"]
    assert etag, "ETag manquant sur la liste taxonomies"
    cache_control = response["Cache-Control"]
    assert "max-age=300" in cache_control
    assert "stale-while-revalidate=3600" in cache_control


@pytest.mark.django_db
def test_taxonomies_returns_304_when_if_none_match(api_client, genre_rpg, genre_action):
    first = api_client.get("/v1/genres/")
    etag = first["ETag"]

    second = api_client.get("/v1/genres/", HTTP_IF_NONE_MATCH=etag)
    assert second.status_code == 304
    # Body vide sur 304.
    assert second.content == b""


@pytest.mark.django_db
def test_taxonomy_etag_changes_when_data_changes(api_client, genre_rpg):
    from catalogs.models import Genre

    first = api_client.get("/v1/genres/")
    first_etag = first["ETag"]

    Genre.objects.create(name="Brand New Genre")

    second = api_client.get("/v1/genres/")
    assert second["ETag"] != first_etag


@pytest.mark.django_db
def test_game_detail_sets_etag(api_client, game_witcher_3):
    response = api_client.get("/v1/games/the-witcher-3/")
    assert response.status_code == 200
    assert response["ETag"]
    assert "max-age=60" in response["Cache-Control"]


@pytest.mark.django_db
def test_game_detail_returns_304_when_unchanged(api_client, game_witcher_3):
    first = api_client.get("/v1/games/the-witcher-3/")
    etag = first["ETag"]

    second = api_client.get("/v1/games/the-witcher-3/", HTTP_IF_NONE_MATCH=etag)
    assert second.status_code == 304


@pytest.mark.django_db
def test_game_detail_etag_changes_when_genre_renamed(api_client, game_witcher_3, genre_rpg):
    # L9 : renommer un genre imbriqué doit faire bouger l'ETag de la fiche,
    # sinon un client recevrait un 304 servant l'ancien nom de genre.
    first = api_client.get("/v1/games/the-witcher-3/")
    first_etag = first["ETag"]

    genre_rpg.name = "Action-RPG"
    genre_rpg.save()

    second = api_client.get("/v1/games/the-witcher-3/")
    assert second["ETag"] != first_etag
    # Et l'ancien ETag ne doit plus produire un 304.
    revalidate = api_client.get("/v1/games/the-witcher-3/", HTTP_IF_NONE_MATCH=first_etag)
    assert revalidate.status_code == 200


@pytest.mark.django_db
def test_games_list_etag_includes_query(api_client, game_witcher_3, game_hades, genre_rpg):
    # Sans filtre vs avec filtre → ETag doit différer (etag_include_query=True).
    no_filter = api_client.get("/v1/games/")
    with_filter = api_client.get(f"/v1/games/?genre={genre_rpg.id}")
    assert no_filter["ETag"] != with_filter["ETag"]


# ---------------------------------------------------------------------------
# Anti-stampede : cached_or_compute_with_lock (utilisé par sitemap + year_range)
# ---------------------------------------------------------------------------


def test_cached_or_compute_with_lock_computes_and_caches():
    from catalogs.cache import cached_or_compute_with_lock
    from django.core.cache import cache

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
    from catalogs import cache as cache_mod
    from catalogs.cache import cached_or_compute_with_lock
    from django.core.cache import cache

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
    from catalogs import cache as cache_mod
    from catalogs.cache import cached_or_compute_with_lock
    from django.core.cache import cache

    cache.clear()
    key = "test:stampede:timeout"
    # Verrou tenu mais aucune valeur ne sera jamais publiée.
    cache.add(f"{key}:lock", "1", 30)

    monkeypatch.setattr(cache_mod.time, "sleep", lambda _s: None)
    # Réduit le budget d'attente pour ne pas ralentir le test.
    monkeypatch.setattr(cache_mod, "_STAMPEDE_WAIT_TOTAL", 0.01)

    assert cached_or_compute_with_lock(key, lambda: "fallback", ttl=60) == "fallback"
