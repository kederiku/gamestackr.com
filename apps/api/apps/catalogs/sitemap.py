"""Sitemap.xml dynamique pour Gamestackr.

Endpoint exposé à `/sitemap.xml` (rooté à la racine, pas `/v1/`). Liste
toutes les routes publiques du frontend pour aider les bots à découvrir
le contenu sans crawler le SPA en JS.

URLs déclarées :
- Routes statiques : `/`, `/browse`
- `/games/{slug}` pour chaque Game (lastmod = updated_at)
- `/creators/{slug}` pour chaque Creator (lastmod = updated_at)
- `/browse?tag={id}` pour chaque Tag (lastmod = max(games.updated_at)
  associés au tag)

Format conforme à la spec sitemaps.org. Cache HTTP 1h côté CDN/navigateur
pour ne pas regen à chaque crawl.
"""

from xml.sax.saxutils import escape

from catalogs.models import Game, Tag
from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse
from streaming.models import Creator

from .cache import SITEMAP_CACHE_KEY, SITEMAP_TTL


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

    # Browse filtré par tag — donne aux bots des landing pages thématiques.
    for tag in Tag.objects.only("id", "updated_at").iterator():
        entries.append(
            _url_entry(
                f"{base}/browse?tag={tag.id}",
                tag.updated_at.date().isoformat(),
                "weekly",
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

    Cache Redis 24h : le rendu fait 3 cursors plein-table (Game/Creator/Tag).
    Invalidation par signal sur tout changement catalogs/streaming
    (cf. signals._invalidate_sitemap_on_catalog_change).
    """
    body = cache.get(SITEMAP_CACHE_KEY)
    if body is None:
        body = _build_sitemap_xml()
        cache.set(SITEMAP_CACHE_KEY, body, timeout=SITEMAP_TTL)

    response = HttpResponse(body, content_type="application/xml; charset=utf-8")
    # Cache 1h navigateur/CDN : le client peut servir sans round-trip pendant
    # 60min. SWR 24h pour les bots patient (Bing) qui acceptent du contenu daté.
    response["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=86400"
    return response
