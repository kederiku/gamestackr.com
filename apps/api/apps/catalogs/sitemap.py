"""Sitemap.xml dynamique pour Gamestackr.

Endpoint exposé à `/sitemap.xml` (rooté à la racine, pas `/v1/`). Liste
toutes les routes publiques du frontend pour aider les bots à découvrir
le contenu sans crawler le SPA en JS.

URLs déclarées :
- Routes statiques : `/`, `/browse`
- `/games/{slug}` pour chaque Game
- `/creators/{slug}` pour chaque Creator
- `/genres/{slug}`, `/franchises/{slug}`, `/tags/{slug}` pour chaque taxonomy
- `/studios/{slug}` pour chaque Company avec au moins un jeu rattaché
- `/platforms/{slug}` pour chaque Platform avec au moins un jeu rattaché
- `/age-ratings/{slug}` pour chaque AgeRating avec au moins un jeu rattaché

Format conforme à la spec sitemaps.org. Cache Redis 24h + HTTP 1h.
"""

from xml.sax.saxutils import escape

from catalogs.models import AgeRating, Company, Franchise, Game, Genre, Platform, Tag
from django.conf import settings
from django.db.models import Count
from django.http import HttpResponse
from streaming.models import Creator

from .cache import (
    SITEMAP_CACHE_KEY,
    SITEMAP_TTL,
    cached_or_compute_with_lock,
)

# Chemins des pages légales (RGPD/LCEN) indexables. Source de vérité côté front :
# `LEGAL_PATHS` dans packages/constants (+ le router web). Dupliqué ici car Python
# ne peut pas importer le package TS — à garder synchronisé en cas d'ajout/rename.
LEGAL_SITEMAP_PATHS = (
    "/confidentialite",
    "/mentions-legales",
    "/cgu",
    "/cookies",
)


def _url_entry(loc: str, lastmod: str | None, changefreq: str, priority: str) -> str:
    parts = [f"<loc>{escape(loc)}</loc>"]
    if lastmod:
        parts.append(f"<lastmod>{lastmod}</lastmod>")
    parts.append(f"<changefreq>{changefreq}</changefreq>")
    parts.append(f"<priority>{priority}</priority>")
    return "<url>" + "".join(parts) + "</url>"


def _build_sitemap_xml() -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    entries: list[str] = []

    # Routes statiques.
    entries.append(_url_entry(f"{base}/", None, "daily", "1.0"))
    entries.append(_url_entry(f"{base}/browse", None, "daily", "0.9"))
    # Index taxonomies — pages-mères qui listent toutes les entrées d'une
    # taxonomy. Donnent aux bots un point d'entrée pour découvrir tous les
    # hubs en 1 click.
    for path in (
        "/genres",
        "/franchises",
        "/tags",
        "/studios",
        "/platforms",
        "/age-ratings",
    ):
        entries.append(_url_entry(f"{base}{path}", None, "weekly", "0.7"))

    # Pages légales (RGPD/LCEN) — indexables, contenu quasi statique.
    # Chemins centralisés dans `LEGAL_SITEMAP_PATHS` (cf. note source de vérité TS).
    for path in LEGAL_SITEMAP_PATHS:
        entries.append(_url_entry(f"{base}{path}", None, "yearly", "0.3"))

    # Fiches jeu (~175 entries dans le dataset actuel ; pas de pagination
    # nécessaire avant ~50k URLs).
    for game in Game.objects.only("slug", "updated_at").iterator():
        entries.append(
            _url_entry(
                f"{base}/games/{game.slug}",
                game.updated_at.date().isoformat(),
                "weekly",
                "0.8",
            )
        )

    for creator in Creator.objects.only("slug", "updated_at").iterator():
        entries.append(
            _url_entry(
                f"{base}/creators/{creator.slug}",
                creator.updated_at.date().isoformat(),
                "weekly",
                "0.7",
            )
        )

    # Pages hub par taxonomy (`/genres/<slug>`, etc.) — landing pages
    # thématiques canoniques, indexables séparément. On ne liste que celles
    # qui ont au moins 1 jeu rattaché : sinon 1 page hub vide indexée n'apporte
    # rien et dilue le crawl budget.
    for genre in (
        Genre.objects.only("slug", "updated_at")
        .annotate(n=Count("games"))
        .filter(n__gt=0)
        .iterator()
    ):
        entries.append(
            _url_entry(
                f"{base}/genres/{genre.slug}",
                genre.updated_at.date().isoformat(),
                "weekly",
                "0.6",
            )
        )

    for franchise in (
        Franchise.objects.only("slug", "updated_at")
        .annotate(n=Count("games"))
        .filter(n__gt=0)
        .iterator()
    ):
        entries.append(
            _url_entry(
                f"{base}/franchises/{franchise.slug}",
                franchise.updated_at.date().isoformat(),
                "weekly",
                "0.6",
            )
        )

    for tag in (
        Tag.objects.only("slug", "updated_at").annotate(n=Count("games")).filter(n__gt=0).iterator()
    ):
        entries.append(
            _url_entry(
                f"{base}/tags/{tag.slug}",
                tag.updated_at.date().isoformat(),
                "weekly",
                "0.5",
            )
        )

    # Studios / plateformes : on filtre celles avec ≥1 jeu via Count, sinon
    # on indexerait des pages vides (Company seedée pour future utilisation,
    # Platform sans release encore référencée, etc.).
    for company in (
        Company.objects.only("slug", "updated_at")
        .annotate(n=Count("games"))
        .filter(n__gt=0)
        .iterator()
    ):
        entries.append(
            _url_entry(
                f"{base}/studios/{company.slug}",
                company.updated_at.date().isoformat(),
                "monthly",
                "0.5",
            )
        )

    for platform in (
        Platform.objects.only("slug", "updated_at")
        .annotate(n=Count("releases"))
        .filter(n__gt=0)
        .iterator()
    ):
        entries.append(
            _url_entry(
                f"{base}/platforms/{platform.slug}",
                platform.updated_at.date().isoformat(),
                "monthly",
                "0.5",
            )
        )

    # Hubs classifications (PEGI 18, ESRB Mature, …) — uniquement les ratings
    # ayant au moins un jeu rattaché (sinon page hub vide qui dilue le crawl).
    for rating in (
        AgeRating.objects.only("slug", "updated_at")
        .annotate(n=Count("games"))
        .filter(n__gt=0)
        .iterator()
    ):
        entries.append(
            _url_entry(
                f"{base}/age-ratings/{rating.slug}",
                rating.updated_at.date().isoformat(),
                "monthly",
                "0.5",
            )
        )

    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(entries)
        + "</urlset>"
    )


def sitemap_view(_request) -> HttpResponse:
    """GET /sitemap.xml — sitemap dynamique listant toutes les routes
    publiques crawlables.

    Cache Redis 24h : le rendu fait 9 cursors/aggregates plein-table. Après
    invalidation par signal, un verrou Redis court évite que N requêtes
    concurrentes rebuildent toutes en même temps (stampede) — un seul recompute,
    les autres relisent le cache une fois publié.
    Invalidation par signal sur tout changement catalogs/streaming
    (cf. signals._invalidate_sitemap_on_catalog_change).
    """
    body = cached_or_compute_with_lock(SITEMAP_CACHE_KEY, _build_sitemap_xml, ttl=SITEMAP_TTL)

    response = HttpResponse(body, content_type="application/xml; charset=utf-8")
    # Cache 1h navigateur/CDN : le client peut servir sans round-trip pendant
    # 60min. SWR 24h pour les bots patient (Bing) qui acceptent du contenu daté.
    response["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=86400"
    return response
