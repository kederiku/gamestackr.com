"""Tests pour le sitemap.xml dynamique servi à GET /sitemap.xml."""

import pytest


@pytest.mark.django_db
def test_sitemap_returns_xml(api_client):
    response = api_client.get("/sitemap.xml")
    assert response.status_code == 200
    assert response["Content-Type"].startswith("application/xml")
    body = response.content.decode("utf-8")
    assert body.startswith("<?xml")
    assert "<urlset" in body
    assert "</urlset>" in body


@pytest.mark.django_db
def test_sitemap_lists_static_routes(api_client):
    response = api_client.get("/sitemap.xml")
    body = response.content.decode("utf-8")
    # Les routes statiques (home, browse) doivent toujours figurer même
    # quand la BDD est vide.
    assert "<loc>https://gamestackr.com/</loc>" in body
    assert "<loc>https://gamestackr.com/browse</loc>" in body


@pytest.mark.django_db
def test_sitemap_includes_legal_pages(api_client):
    response = api_client.get("/sitemap.xml")
    body = response.content.decode("utf-8")
    for path in ("/confidentialite", "/mentions-legales", "/cgu", "/cookies"):
        assert f"<loc>https://gamestackr.com{path}</loc>" in body


@pytest.mark.django_db
def test_sitemap_includes_game_urls(api_client, game_witcher_3, game_hades):
    response = api_client.get("/sitemap.xml")
    body = response.content.decode("utf-8")
    assert "https://gamestackr.com/games/the-witcher-3" in body
    assert "https://gamestackr.com/games/hades" in body


@pytest.mark.django_db
def test_sitemap_cache_control_set(api_client):
    response = api_client.get("/sitemap.xml")
    cc = response["Cache-Control"]
    assert "max-age=3600" in cc
    assert "stale-while-revalidate" in cc


@pytest.mark.django_db
def test_sitemap_includes_taxonomy_hub_urls(
    api_client,
    genre_rpg,
    franchise_witcher,
    tag_indie,
    company_fromsoftware,
    platform_ps5,
    game_elden_ring,
):
    """Les pages hub (/genres/<slug>, /franchises/<slug>, etc.) doivent
    figurer dans le sitemap pour que Google les découvre.

    Toutes les taxonomies (genres/franchises/tags comme studios/platforms)
    ne sont listées que si elles ont ≥1 jeu rattaché (filtre Count > 0). On
    rattache donc explicitement chacune à game_elden_ring.
    """
    from catalogs.models import Country, GameCompany, GameRelease
    from django.core.cache import cache

    # Setup : on associe genre/franchise/tag + studio + plateforme à
    # game_elden_ring pour que toutes les pages hub soient éligibles au sitemap.
    game_elden_ring.genres.add(genre_rpg)
    game_elden_ring.franchises.add(franchise_witcher)
    game_elden_ring.tags.add(tag_indie)
    GameCompany.objects.create(game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER")
    fr_country, _ = Country.objects.get_or_create(
        code="FR", defaults={"name": "France", "macro_region": "EUROPE"}
    )
    release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
    release.countries.add(fr_country)

    cache.delete("sitemap:xml")  # bust le cache pour forcer le rebuild
    response = api_client.get("/sitemap.xml")
    body = response.content.decode("utf-8")
    assert f"/genres/{genre_rpg.slug}" in body
    assert f"/franchises/{franchise_witcher.slug}" in body
    assert f"/tags/{tag_indie.slug}" in body
    assert f"/studios/{company_fromsoftware.slug}" in body
    assert f"/platforms/{platform_ps5.slug}" in body


@pytest.mark.django_db
def test_sitemap_includes_index_pages(api_client):
    """Les pages d'index (/genres, /franchises, /tags, /studios, /platforms)
    doivent figurer dans le sitemap pour permettre aux bots de découvrir
    tous les hubs en 1 click."""
    response = api_client.get("/sitemap.xml")
    body = response.content.decode("utf-8")
    assert "<loc>https://gamestackr.com/genres</loc>" in body
    assert "<loc>https://gamestackr.com/franchises</loc>" in body
    assert "<loc>https://gamestackr.com/tags</loc>" in body
    assert "<loc>https://gamestackr.com/studios</loc>" in body
    assert "<loc>https://gamestackr.com/platforms</loc>" in body


@pytest.mark.django_db
def test_sitemap_skips_studios_without_games(api_client, company_fromsoftware):
    """Un studio sans jeu rattaché ne doit pas figurer (page vide → dilue
    le crawl budget Google)."""
    from django.core.cache import cache

    cache.delete("sitemap:xml")
    response = api_client.get("/sitemap.xml")
    body = response.content.decode("utf-8")
    assert f"/studios/{company_fromsoftware.slug}" not in body
