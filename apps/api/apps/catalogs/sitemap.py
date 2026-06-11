"""Sitemap dynamique pour Gamestackr — index + sitemaps enfants paginés.

`/sitemap.xml` est un **sitemap index** (et non plus un `<urlset>` unique) : il
référence des sitemaps enfants, un par section, paginés à `SITEMAP_PAGE_SIZE`
URLs. C'est indispensable pour anticiper la croissance : la spec sitemaps.org
plafonne CHAQUE fichier à 50 000 URLs / 50 Mo (au-delà, les bots ignorent le
surplus), et le catalogue de vidéos Let's Play — le gros du volume — dépassera
ces bornes avec le temps.

Enfants servis à `/sitemap-<section>-<page>.xml` (page 1-indexée) :
- `static`  : `/`, `/browse`, index taxonomies, pages légales (toujours 1 page)
- `games` / `creators` / `videos` : 1+ pages chacun selon le volume
- `genres` / `franchises` / `tags` / `studios` / `platforms` / `age-ratings` :
  pages hub (uniquement celles ayant ≥1 jeu/release rattaché)

L'index et chaque enfant sont cachés en Redis 24h (verrou anti-stampede, cf.
`cached_or_compute_with_lock`) et invalidés EN BLOC (`invalidate_sitemap_cache`
→ bump de la version incluse dans les clés, cf. `cache.sitemap_cache_key`) par
signal sur tout changement catalogs/streaming
(cf. `signals._invalidate_list_etag_on_catalog_change`). Cache HTTP 1h en sortie.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any
from xml.sax.saxutils import escape

from catalogs.models import AgeRating, Company, Franchise, Game, Genre, Platform, Tag
from django.conf import settings
from django.db.models import Max, QuerySet
from django.http import Http404, HttpResponse
from streaming.models import Creator, Video

from core.cache import cached_or_compute_with_lock

from .cache import SITEMAP_TTL, sitemap_cache_key

# Limite dure de la spec sitemaps.org : 50 000 URLs / fichier. On garde une
# marge (au-delà, OU > 50 Mo, le fichier est ignoré par Google).
SITEMAP_PAGE_SIZE = 45_000

# Cache-Control en sortie : 1h navigateur/CDN, SWR 24h pour les bots patients.
_SITEMAP_CACHE_CONTROL = "public, max-age=3600, stale-while-revalidate=86400"

# Chemins des pages légales (RGPD/LCEN) indexables. Source de vérité côté front :
# `LEGAL_PATHS` dans packages/constants (+ le router web). Dupliqué ici car Python
# ne peut pas importer le package TS — à garder synchronisé en cas d'ajout/rename.
_LEGAL_SITEMAP_PATHS = (
    "/confidentialite",
    "/mentions-legales",
    "/cgu",
    "/cookies",
)


# ───────────────────────────────────────────────────────────────────────────
# Helpers XML
# ───────────────────────────────────────────────────────────────────────────
def _url_entry(loc: str, lastmod: str | None, changefreq: str, priority: str) -> str:
    parts = [f"<loc>{escape(loc)}</loc>"]
    if lastmod:
        parts.append(f"<lastmod>{lastmod}</lastmod>")
    parts.append(f"<changefreq>{changefreq}</changefreq>")
    parts.append(f"<priority>{priority}</priority>")
    return "<url>" + "".join(parts) + "</url>"


def _sitemap_ref(loc: str, lastmod: str | None) -> str:
    parts = [f"<loc>{escape(loc)}</loc>"]
    if lastmod:
        parts.append(f"<lastmod>{lastmod}</lastmod>")
    return "<sitemap>" + "".join(parts) + "</sitemap>"


def _wrap_urlset(entries: list[str]) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(entries)
        + "</urlset>"
    )


def _wrap_index(refs: list[str]) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(refs)
        + "</sitemapindex>"
    )


# ───────────────────────────────────────────────────────────────────────────
# Sections model-backed (paginées)
# ───────────────────────────────────────────────────────────────────────────
@dataclass(frozen=True)
class _ModelSection:
    """Une section paginable du sitemap, adossée à un queryset.

    `get_queryset` retourne un queryset ORDONNÉ STABLEMENT (par pk) pour que les
    bornes de page soient cohérentes d'une requête à l'autre. `build_path`
    transforme une instance en chemin relatif (`/games/<slug>`).
    """

    name: str
    changefreq: str
    priority: str
    get_queryset: Callable[[], QuerySet]
    build_path: Callable[[Any], str]


def _games_qs() -> QuerySet:
    # `.published()` : un jeu dépublié (published_at NULL) est 404 côté front,
    # donc l'indexer = soft-404 qui dilue le crawl budget (cohérent avec l'API
    # publique, cf. GameService).
    return Game.objects.published().only("slug", "updated_at").order_by("pk")


def _creators_qs() -> QuerySet:
    return Creator.objects.only("slug", "updated_at").order_by("pk")


def _videos_qs() -> QuerySet:
    # Cascade visibilité : seules les vidéos de playlists visibles (cohérent
    # avec l'API qui 404 sur une playlist masquée).
    return Video.objects.visible().only("youtube_id", "updated_at", "playlist_id").order_by("pk")


def _taxonomy_qs(model: type, *, game_path: str) -> QuerySet:
    # Entrées ayant ≥1 jeu PUBLIÉ rattaché (filtre sur `published_at`, pas juste
    # l'existence du lien), dédupliquées, SANS annotate+GROUP BY (qui
    # compliquerait count()/aggregate/slice). Un hub dont tous les jeux sont
    # dépubliés rendrait une page vide = soft-404 qui dilue le crawl budget.
    # `game_path` = chemin de la taxonomy vers `Game.published_at` : direct
    # (`games`) pour genre/franchise/tag, via through (`games__game`) pour
    # studio/age-rating, `releases__game` pour plateforme.
    return (
        model.objects.filter(**{f"{game_path}__published_at__isnull": False})
        .distinct()
        .only("slug", "updated_at")
        .order_by("pk")
    )


# Ordre = ordre d'apparition dans l'index. Games/creators/videos d'abord
# (volume + valeur SEO), puis les hubs taxonomies.
_MODEL_SECTIONS: tuple[_ModelSection, ...] = (
    _ModelSection("games", "weekly", "0.8", _games_qs, lambda g: f"/games/{g.slug}"),
    _ModelSection("creators", "weekly", "0.7", _creators_qs, lambda c: f"/creators/{c.slug}"),
    _ModelSection(
        "videos",
        "monthly",
        "0.6",
        _videos_qs,
        lambda v: f"/playlists/{v.playlist_id}/videos/{v.youtube_id}",
    ),
    _ModelSection(
        "genres",
        "weekly",
        "0.6",
        lambda: _taxonomy_qs(Genre, game_path="games"),
        lambda o: f"/genres/{o.slug}",
    ),
    _ModelSection(
        "franchises",
        "weekly",
        "0.6",
        lambda: _taxonomy_qs(Franchise, game_path="games"),
        lambda o: f"/franchises/{o.slug}",
    ),
    _ModelSection(
        "tags",
        "weekly",
        "0.5",
        lambda: _taxonomy_qs(Tag, game_path="games"),
        lambda o: f"/tags/{o.slug}",
    ),
    _ModelSection(
        "studios",
        "monthly",
        "0.5",
        lambda: _taxonomy_qs(Company, game_path="games__game"),
        lambda o: f"/studios/{o.slug}",
    ),
    _ModelSection(
        "platforms",
        "monthly",
        "0.5",
        lambda: _taxonomy_qs(Platform, game_path="releases__game"),
        lambda o: f"/platforms/{o.slug}",
    ),
    _ModelSection(
        "age-ratings",
        "monthly",
        "0.5",
        lambda: _taxonomy_qs(AgeRating, game_path="games__game"),
        lambda o: f"/age-ratings/{o.slug}",
    ),
)

_SECTION_BY_NAME: dict[str, _ModelSection] = {s.name: s for s in _MODEL_SECTIONS}


def _page_count(total: int) -> int:
    """Nombre de pages pour `total` URLs (au moins 1 si `total` > 0)."""
    return math.ceil(total / SITEMAP_PAGE_SIZE)


# ───────────────────────────────────────────────────────────────────────────
# Builders (XML)
# ───────────────────────────────────────────────────────────────────────────
def _build_static_urlset() -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    entries = [
        _url_entry(f"{base}/", None, "daily", "1.0"),
        _url_entry(f"{base}/browse", None, "daily", "0.9"),
    ]
    # Index taxonomies — pages-mères listant toutes les entrées d'une taxonomy.
    for path in ("/genres", "/franchises", "/tags", "/studios", "/platforms", "/age-ratings"):
        entries.append(_url_entry(f"{base}{path}", None, "weekly", "0.7"))
    # Pages légales — contenu quasi statique.
    for path in _LEGAL_SITEMAP_PATHS:
        entries.append(_url_entry(f"{base}{path}", None, "yearly", "0.3"))
    # Page contact (indexable). Miroir de CONTACT_PATH (packages/constants) —
    # même contrainte de synchro que _LEGAL_SITEMAP_PATHS.
    entries.append(_url_entry(f"{base}/contact", None, "yearly", "0.3"))
    return _wrap_urlset(entries)


def _build_section_page(section: _ModelSection, page: int) -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    start = (page - 1) * SITEMAP_PAGE_SIZE
    rows = section.get_queryset()[start : start + SITEMAP_PAGE_SIZE]
    entries = [
        _url_entry(
            f"{base}{section.build_path(obj)}",
            obj.updated_at.date().isoformat(),
            section.changefreq,
            section.priority,
        )
        for obj in rows
    ]
    return _wrap_urlset(entries)


def _build_sitemap_index() -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    # `static` est toujours présent (routes fixes + légal) et tient en 1 page.
    refs = [_sitemap_ref(f"{base}/sitemap-static-1.xml", None)]
    for section in _MODEL_SECTIONS:
        qs = section.get_queryset()
        total = qs.count()
        if total == 0:
            # Pas de page vide indexée → ne dilue pas le crawl budget.
            continue
        lastmod_dt = qs.aggregate(m=Max("updated_at"))["m"]
        lastmod = lastmod_dt.date().isoformat() if lastmod_dt else None
        for page in range(1, _page_count(total) + 1):
            refs.append(_sitemap_ref(f"{base}/sitemap-{section.name}-{page}.xml", lastmod))
    return _wrap_index(refs)


# ───────────────────────────────────────────────────────────────────────────
# Vues
# ───────────────────────────────────────────────────────────────────────────
def _xml_response(body: str) -> HttpResponse:
    response = HttpResponse(body, content_type="application/xml; charset=utf-8")
    response["Cache-Control"] = _SITEMAP_CACHE_CONTROL
    return response


def sitemap_index_view(_request) -> HttpResponse:
    """GET /sitemap.xml — sitemap index listant tous les enfants paginés.

    Cache Redis 24h (verrou anti-stampede). Invalidé en bloc par signal sur tout
    changement catalogs/streaming. L'index recalcule des COUNT/MAX par section
    (cheap) au rebuild uniquement.
    """
    body = cached_or_compute_with_lock(
        sitemap_cache_key("index"), _build_sitemap_index, ttl=SITEMAP_TTL
    )
    return _xml_response(body)


def sitemap_section_view(_request, section: str, page: str) -> HttpResponse:
    """GET /sitemap-<section>-<page>.xml — un enfant paginé.

    404 si la section est inconnue ou la page hors borne (évite d'indexer/cacher
    des fichiers vides et borne le nombre de clés de cache).
    """
    page_num = int(page)
    if page_num < 1:
        raise Http404("Page de sitemap invalide.")

    if section == "static":
        if page_num != 1:
            raise Http404("La section static tient en une seule page.")
        body = cached_or_compute_with_lock(
            sitemap_cache_key("static:1"), _build_static_urlset, ttl=SITEMAP_TTL
        )
        return _xml_response(body)

    model_section = _SECTION_BY_NAME.get(section)
    if model_section is None:
        raise Http404("Section de sitemap inconnue.")

    # Section vide (total=0 → 0 page) : 404. Sinon pages valides = 1.._page_count.
    total = model_section.get_queryset().count()
    if page_num > _page_count(total):
        raise Http404("Page de sitemap hors borne (section vide ou page inexistante).")

    body = cached_or_compute_with_lock(
        sitemap_cache_key(f"{section}:{page_num}"),
        lambda: _build_section_page(model_section, page_num),
        ttl=SITEMAP_TTL,
    )
    return _xml_response(body)
