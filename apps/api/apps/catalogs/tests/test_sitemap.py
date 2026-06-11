"""Tests du sitemap dynamique : index `/sitemap.xml` + enfants paginés
`/sitemap-<section>-<page>.xml`."""

import pytest
from catalogs import sitemap
from django.core.cache import cache


@pytest.fixture(autouse=True)
def _clear_sitemap_cache():
    """Slate propre : les entrées `sitemap:*` sont partagées (Redis) entre tests."""
    cache.clear()
    yield
    cache.clear()


def _body(api_client, path: str) -> str:
    response = api_client.get(path)
    assert response.status_code == 200, path
    return response.content.decode("utf-8")


# ─── Index ──────────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_index_is_a_sitemapindex(api_client):
    response = api_client.get("/sitemap.xml")
    assert response.status_code == 200
    assert response["Content-Type"].startswith("application/xml")
    body = response.content.decode("utf-8")
    assert body.startswith("<?xml")
    assert "<sitemapindex" in body
    # static est toujours référencé (routes fixes + légal).
    assert "<loc>https://gamestackr.com/sitemap-static-1.xml</loc>" in body


@pytest.mark.django_db
def test_index_references_sections_with_content(api_client, game_witcher_3):
    body = _body(api_client, "/sitemap.xml")
    # Un jeu existe → la section games est référencée.
    assert "/sitemap-games-1.xml" in body
    # Aucune vidéo → la section videos n'est PAS référencée (pas de page vide).
    assert "/sitemap-videos-1.xml" not in body


# ─── Enfant static ────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_static_child_lists_fixed_routes_and_legal(api_client):
    body = _body(api_client, "/sitemap-static-1.xml")
    assert "<urlset" in body
    assert "<loc>https://gamestackr.com/</loc>" in body
    assert "<loc>https://gamestackr.com/browse</loc>" in body
    for path in ("/confidentialite", "/mentions-legales", "/cgu", "/cookies", "/contact"):
        assert f"<loc>https://gamestackr.com{path}</loc>" in body
    # Pages index taxonomies.
    for path in ("/genres", "/franchises", "/tags", "/studios", "/platforms"):
        assert f"<loc>https://gamestackr.com{path}</loc>" in body


@pytest.mark.django_db
def test_static_child_rejects_page_2(api_client):
    assert api_client.get("/sitemap-static-2.xml").status_code == 404


# ─── Enfant games ─────────────────────────────────────────────────────────────
@pytest.mark.django_db
def test_games_child_lists_game_urls(api_client, game_witcher_3, game_hades):
    body = _body(api_client, "/sitemap-games-1.xml")
    assert "https://gamestackr.com/games/the-witcher-3" in body
    assert "https://gamestackr.com/games/hades" in body


# ─── Enfant videos (cascade visibilité) ───────────────────────────────────────
@pytest.mark.django_db
def test_videos_child_lists_visible_playlist_videos(api_client, game_hades):
    from streaming.models import Creator, Playlist, Video

    creator = Creator.objects.create(name="Vykker", channel_url="https://youtube.com/@vykker")
    playlist = Playlist.objects.create(
        name="Hades Run", creator=creator, game=game_hades, is_visible=True
    )
    Video.objects.create(
        playlist=playlist, youtube_id="vid000abc12", duration_seconds=600, title="Ep 1", order=0
    )

    index = _body(api_client, "/sitemap.xml")
    assert "/sitemap-videos-1.xml" in index
    body = _body(api_client, "/sitemap-videos-1.xml")
    assert f"/playlists/{playlist.id}/videos/vid000abc12" in body


@pytest.mark.django_db
def test_videos_of_invisible_playlist_are_excluded(api_client, game_hades):
    from streaming.models import Creator, Playlist, Video

    creator = Creator.objects.create(name="Hidden", channel_url="https://youtube.com/@hidden")
    playlist = Playlist.objects.create(
        name="Hidden Run", creator=creator, game=game_hades, is_visible=False
    )
    Video.objects.create(
        playlist=playlist, youtube_id="hiddenvid01", duration_seconds=600, title="Ep 1", order=0
    )

    # Aucune vidéo visible → section videos absente de l'index, child vide en 404.
    assert "/sitemap-videos-1.xml" not in _body(api_client, "/sitemap.xml")
    assert api_client.get("/sitemap-videos-1.xml").status_code == 404


# ─── Enfants taxonomies ───────────────────────────────────────────────────────
@pytest.mark.django_db
def test_taxonomy_children_list_hub_urls(
    api_client,
    genre_rpg,
    franchise_witcher,
    tag_indie,
    company_fromsoftware,
    platform_ps5,
    game_elden_ring,
):
    from catalogs.models import Country, GameCompany, GameRelease

    game_elden_ring.genres.add(genre_rpg)
    game_elden_ring.franchises.add(franchise_witcher)
    game_elden_ring.tags.add(tag_indie)
    GameCompany.objects.create(game=game_elden_ring, company=company_fromsoftware, role="DEVELOPER")
    fr_country, _ = Country.objects.get_or_create(
        code="FR", defaults={"name": "France", "macro_region": "EUROPE"}
    )
    release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
    release.countries.add(fr_country)

    cache.clear()  # busté après les .add() (m2m_changed n'invalide pas toujours)
    assert f"/genres/{genre_rpg.slug}" in _body(api_client, "/sitemap-genres-1.xml")
    assert f"/franchises/{franchise_witcher.slug}" in _body(api_client, "/sitemap-franchises-1.xml")
    assert f"/tags/{tag_indie.slug}" in _body(api_client, "/sitemap-tags-1.xml")
    assert f"/studios/{company_fromsoftware.slug}" in _body(api_client, "/sitemap-studios-1.xml")
    assert f"/platforms/{platform_ps5.slug}" in _body(api_client, "/sitemap-platforms-1.xml")


@pytest.mark.django_db
def test_studio_without_games_absent(api_client, company_fromsoftware):
    # Aucun jeu rattaché → section studios vide → child 404, absent de l'index.
    assert "/sitemap-studios-1.xml" not in _body(api_client, "/sitemap.xml")
    assert api_client.get("/sitemap-studios-1.xml").status_code == 404


# ─── Visibilité : jeux dépubliés exclus (anti soft-404 indexé) ────────────────
@pytest.mark.django_db
def test_unpublished_game_absent_from_games_section(api_client, game_witcher_3):
    from catalogs.models import Game

    # `published_at=None` = jeu dépublié → 404 côté front, donc absent du sitemap.
    Game.objects.create(name="Secret Draft", published_at=None)

    body = _body(api_client, "/sitemap-games-1.xml")
    assert "https://gamestackr.com/games/the-witcher-3" in body  # publié → présent
    assert "/games/secret-draft" not in body  # dépublié → absent


@pytest.mark.django_db
def test_taxonomy_hub_absent_when_only_unpublished_games(api_client, genre_action):
    from catalogs.models import Game

    # Genre rattaché UNIQUEMENT à un jeu dépublié : la page hub serait vide
    # (soft-404) → la section genres doit rester vide (404 + absente de l'index).
    draft = Game.objects.create(name="Draft Only", published_at=None)
    draft.genres.add(genre_action)

    assert "/sitemap-genres-1.xml" not in _body(api_client, "/sitemap.xml")
    assert api_client.get("/sitemap-genres-1.xml").status_code == 404


# ─── Pagination (anticipation du gros volume) ─────────────────────────────────
@pytest.mark.django_db
def test_videos_paginated_when_over_page_size(api_client, game_hades, monkeypatch):
    """Avec une page size réduite à 2, 3 vidéos → 2 pages référencées par l'index,
    chacune servie séparément (anticipe la limite spec 50k)."""
    from streaming.models import Creator, Playlist, Video

    monkeypatch.setattr(sitemap, "SITEMAP_PAGE_SIZE", 2)

    creator = Creator.objects.create(name="Prolific", channel_url="https://youtube.com/@p")
    playlist = Playlist.objects.create(
        name="Long Run", creator=creator, game=game_hades, is_visible=True
    )
    for i in range(3):
        Video.objects.create(
            playlist=playlist,
            youtube_id=f"vid{i:08d}",
            duration_seconds=100,
            title=f"Ep {i}",
            order=i,
        )

    cache.clear()
    index = _body(api_client, "/sitemap.xml")
    assert "/sitemap-videos-1.xml" in index
    assert "/sitemap-videos-2.xml" in index
    assert "/sitemap-videos-3.xml" not in index  # 3 vidéos / 2 = 2 pages

    page1 = _body(api_client, "/sitemap-videos-1.xml")
    page2 = _body(api_client, "/sitemap-videos-2.xml")
    assert page1.count("<url>") == 2
    assert page2.count("<url>") == 1
    # Aucun chevauchement entre les pages.
    assert "vid00000000" in page1
    assert "vid00000002" in page2
    # Page hors borne → 404.
    assert api_client.get("/sitemap-videos-3.xml").status_code == 404


# ─── Robustesse routage ───────────────────────────────────────────────────────
@pytest.mark.django_db
def test_unknown_section_returns_404(api_client):
    assert api_client.get("/sitemap-bogus-1.xml").status_code == 404


@pytest.mark.django_db
def test_cache_control_set_on_index_and_child(api_client):
    for path in ("/sitemap.xml", "/sitemap-static-1.xml"):
        cc = api_client.get(path)["Cache-Control"]
        assert "max-age=3600" in cc
        assert "stale-while-revalidate" in cc
