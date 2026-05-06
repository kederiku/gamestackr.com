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
