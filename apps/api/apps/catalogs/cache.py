"""Mixin DRF pour ajouter ETag + Cache-Control aux endpoints catalog.

Le navigateur (et un éventuel reverse-proxy) gardent la réponse en cache pendant
`max-age` secondes. Au-delà, le client revalide avec `If-None-Match` : on
court-circuite avec 304 (body vide) AVANT de sérialiser, via
`django.utils.cache.get_conditional_response`.

Les primitives génériques (get/set best-effort, verrou anti-stampede,
compteurs de version) vivent dans `core.cache` — ici ne restent que les clés
et la logique métier catalogs.
"""

from __future__ import annotations

import hashlib
from typing import ClassVar
from urllib.parse import parse_qsl, urlencode

from django.db.models import Max
from django.utils.cache import get_conditional_response
from django.utils.http import http_date, quote_etag

from core.cache import (
    bump_cache_version,
    get_cache_version,
    safe_cache_delete,
    safe_cache_get,
    safe_cache_set,
)

# Sentinel pour distinguer "cache hit avec valeur None" vs "cache miss" :
# Django `cache.get()` retourne None dans les deux cas. On encode None via
# une chaîne dédiée et on convertit au retour.
_LIST_LAST_UPDATED_TTL = 60  # secondes
_NONE_SENTINEL = "__none__"

# Préfixe commun aux clés de cache "ETag list" (cf. `list_etag_cache_key`).
ETAG_LIST_KEY_PREFIX = "etag:list:"

# Params de pagination à exclure de la clé de cache du `last_updated` d'une
# liste : le MAX(updated_at) d'une collection est identique quelle que soit la
# page demandée. Les garder dans la clé fragmentait le cache O(pages) par filtre
# (une entrée par cursor/page) sans aucun gain. Couvre les 3 paginations utilisées
# (cursor pour /v1/games/, page/page_size pour les taxonomies & watch sessions).
_PAGINATION_QUERY_PARAMS = frozenset({"cursor", "page", "page_size"})


def _filter_query_for_cache_key(query_string: str) -> str:
    """Query string canonique pour la clé de cache `last_updated`, débarrassée
    des params de PAGINATION (cf. `_PAGINATION_QUERY_PARAMS`) mais conservant
    tous les params de FILTRE réels (genre, plateforme, search, year_min…).

    Tri stable des paires pour que `?genre=1&platform=2` et `?platform=2&genre=1`
    partagent la même entrée."""
    pairs = sorted(
        (k, v)
        for k, v in parse_qsl(query_string, keep_blank_values=True)
        if k not in _PAGINATION_QUERY_PARAMS
    )
    return urlencode(pairs)


# Cache de la map {countries_hash: RegionGroup.pk} pour résoudre en O(1) le
# `matching_group` d'une release sans charger toute la table à chaque
# sérialisation. Invalidé par signal sur post_save / m2m_changed de RegionGroup.
REGION_GROUPS_CACHE_KEY = "region_groups:by_hash"
_REGION_GROUPS_TTL = 3600  # 1h — la table est quasi statique (admin-driven)

# Cache des bornes (min/max) `first_release_year` exposées par le slider de
# browse. Aggregate plein-table à chaque hit sinon — évitable, peu de churn.
GAME_YEAR_RANGE_CACHE_KEY = "game:year_range"
GAME_YEAR_RANGE_TTL = 3600  # 1h — invalidé par signal post_save Game

# Cache des sitemaps rendus. Le sitemap est un INDEX + des enfants paginés
# (cf. catalogs/sitemap.py) → plusieurs entrées de cache sous le préfixe
# commun `sitemap:` (index = `index`, enfants = `<section>:<page>`, composées
# via `sitemap_cache_key`). Browser/CDN cache 1h en sortie ; backend 24h,
# invalidé par signal sur tout changement catalogs/streaming.
SITEMAP_KEY_PREFIX = "sitemap:"
SITEMAP_TTL = 86400  # 24h

# Invalidation par VERSION (O(1)) plutôt que `delete_pattern` (SCAN O(keyspace),
# déclenché à CHAQUE post_save/post_delete catalogs/streaming) : la version
# courante du namespace est incluse dans la composition des clés memo. Bumper
# la version rend toutes les clés de l'ancienne version inaccessibles d'un
# coup ; les entrées orphelines expirent par leur TTL (60s pour les memos
# ETag, 24h pour les sitemaps rendus).
ETAG_LIST_VERSION_KEY = "etag:list:version"
SITEMAP_VERSION_KEY = "sitemap:version"


def list_etag_cache_key(viewset_name: str, filtered_query: str) -> str:
    """Clé memo du `last_updated` d'une liste, versionnée pour invalidation O(1).

    `filtered_query` = query string canonique SANS pagination (cf.
    `_filter_query_for_cache_key`)."""
    version = get_cache_version(ETAG_LIST_VERSION_KEY)
    return f"{ETAG_LIST_KEY_PREFIX}v{version}:{viewset_name}:{filtered_query}"


def sitemap_cache_key(suffix: str) -> str:
    """Clé d'une entrée sitemap rendue, versionnée pour invalidation O(1).

    `suffix` ∈ {"index", "static:1", "<section>:<page>"} (cf. sitemap.py)."""
    version = get_cache_version(SITEMAP_VERSION_KEY)
    return f"{SITEMAP_KEY_PREFIX}v{version}:{suffix}"


def invalidate_list_etag_cache() -> None:
    """Invalide toutes les entrées `etag:list:*` du cache.

    Appelé par les signals post_save/delete des modèles catalogs/streaming
    pour que l'ETag d'une liste change immédiatement quand une donnée bouge
    (sinon le client reçoit un 304 stale jusqu'à expiration de la TTL).

    O(1) : bump du compteur de version inclus dans les clés memo (cf.
    `list_etag_cache_key`) — zéro SCAN Redis. Les entrées de l'ancienne
    version expirent par TTL (60s). Best-effort : si Redis tombe, on log et
    on continue (ce signal tourne dans le path `post_save`).
    """
    bump_cache_version(ETAG_LIST_VERSION_KEY)


def invalidate_region_groups_cache() -> None:
    safe_cache_delete(REGION_GROUPS_CACHE_KEY)


def invalidate_year_range_cache() -> None:
    safe_cache_delete(GAME_YEAR_RANGE_CACHE_KEY)


def invalidate_sitemap_cache() -> None:
    """Invalide toutes les entrées `sitemap:*` (index + enfants paginés).

    Même stratégie que `invalidate_list_etag_cache` : bump de version O(1)
    (cf. `sitemap_cache_key`), les XML orphelins expirent par TTL (24h).
    Best-effort : un Redis HS ne doit pas faire planter le `save()` qui
    déclenche le signal d'invalidation."""
    bump_cache_version(SITEMAP_VERSION_KEY)


def get_region_groups_by_hash() -> dict[str, int]:
    """Map {countries_hash → RegionGroup.pk}, cachée en Redis.

    Retourne juste les pk (pas les instances) pour rester sérializable dans le
    cache et garder la mémoire bornée même si la table grossit.

    Si Redis est down, `safe_cache_get` retourne None → fallback DB direct,
    `safe_cache_set` no-op → l'app continue de fonctionner (juste plus lente).
    """
    cached = safe_cache_get(REGION_GROUPS_CACHE_KEY)
    if cached is not None:
        return cached

    # Import local pour éviter le cycle catalogs.cache → catalogs.models → ...
    from .models import RegionGroup

    by_hash: dict[str, int] = {}
    # On préfère les groupes avec un drapeau dédié pour le tie-break (-flag),
    # puis tri alpha. setdefault → premier gagnant en cas de doublon de hash.
    for pk, hash_ in (
        RegionGroup.objects.exclude(countries_hash="")
        .order_by("-flag", "name")
        .values_list("pk", "countries_hash")
    ):
        by_hash.setdefault(hash_, pk)

    safe_cache_set(REGION_GROUPS_CACHE_KEY, by_hash, timeout=_REGION_GROUPS_TTL)
    return by_hash


# Bump quand le format des URLs/payloads change pour forcer un cache-bust côté
# clients existants (sinon les `If-None-Match` matcheraient l'ancien ETag basé
# uniquement sur `MAX(updated_at)` et renverraient 304 sur des payloads obsolètes).
# Historique :
#   v3 → ajout companies / releases / age_ratings / category / status /
#        first_release_year / parent_game dans GameSerializer.
#   v4 → ajout Platform.release_year dans PlatformSerializer.
#   v5 → drop `description` des serializers Genre/Franchise/Tag/Company.
#   v6 → ajout `*DetailSerializer` (description + games_count) sur retrieve
#        des taxonomies pour les pages hub `/genres/<slug>` etc.
#   v7 → ajout AgeRatingDetailSerializer (description + games_count) pour la
#        page hub `/age-ratings/<slug>`.
#   v8 → AgeRating.organization & ContentDescriptor.organization passent de
#        CharField (string) à FK vers RatingOrganization (objet nested).
#   v9 → ajout `description` sur ContentDescriptor (exposé en list/nested).
#  v10 → catégorie COLLECTION + champs `included_games` / `part_of_collections`
#        / `playlists_count` sur GameDetail ; GameMini enrichi avec `assets`.
#  v11 → GameMini.assets ne filtre plus sur HERO : les cards portrait
#        (GameCardGrid) lisent LIBRARY, le hero détail lit HERO. Renvoyer
#        tous les types laisse le frontend choisir selon le contexte.
#  v12 → les compteurs des taxonomies se limitent aux jeux des listes publiques.
_CACHE_VERSION = 12


def _etag_from_parts(*parts: object) -> str:
    """ETag stable depuis des parties hétérogènes (datetimes, pk, query string).

    Hash SHA-256 tronqué (16 hex) — collision improbable pour notre volume.
    `_CACHE_VERSION` est inclus implicitement par les appelants (cf. ETagMixin).
    """
    raw = "|".join("" if p is None else str(p) for p in parts).encode("utf-8")
    return quote_etag(hashlib.sha256(raw).hexdigest()[:16])


class ETagMixin:
    """Pose ETag/Last-Modified/Cache-Control sur list() et retrieve().

    Sous-classes :
    - `cache_max_age` (sec) : durée du cache "dur" navigateur.
    - `cache_swr` (sec, optionnel) : stale-while-revalidate.
    - `etag_include_query` (bool) : inclut la query string dans l'ETag (utile quand
      les filtres modifient la liste — ex: /v1/games/?genre=12).
    """

    cache_max_age: ClassVar[int] = 0
    cache_swr: ClassVar[int | None] = None
    etag_include_query: ClassVar[bool] = False
    etag_list_catalog_version: ClassVar[bool] = False
    etag_detail_fields: ClassVar[tuple[str, ...]] = ()

    def _cache_control_header(self) -> str:
        parts = [f"public, max-age={self.cache_max_age}"]
        if self.cache_swr:
            parts.append(f"stale-while-revalidate={self.cache_swr}")
        return ", ".join(parts)

    def _list_last_updated(self, queryset):
        """Cache wrapper autour de `_compute_list_last_updated()`.

        Stocke le résultat dans Redis pendant `_LIST_LAST_UPDATED_TTL` (60s)
        keyed sur la classe ViewSet + query string DE FILTRE. La pagination
        (cursor/page/page_size) est exclue de la clé : le MAX(updated_at) d'une
        collection est identique quelle que soit la page → toutes les pages d'un
        même filtre partagent une seule entrée (sinon fragmentation O(pages)).
        Lis-cache → 1 query DB par minute par variante de filtres au lieu d'1
        par request.

        Sous-classes : override `_compute_list_last_updated` (pas cette
        méthode) pour ajouter la logique métier d'agrégation cross-tables.
        """
        request = getattr(self, "request", None)
        if request is None:
            # Appel hors contexte HTTP (test direct du mixin) → pas de cache.
            return self._compute_list_last_updated(queryset)

        query = _filter_query_for_cache_key(request.META.get("QUERY_STRING", ""))
        cache_key = list_etag_cache_key(self.__class__.__name__, query)
        cached = safe_cache_get(cache_key)
        if cached is not None:
            return None if cached == _NONE_SENTINEL else cached

        result = self._compute_list_last_updated(queryset)
        safe_cache_set(
            cache_key,
            result if result is not None else _NONE_SENTINEL,
            timeout=_LIST_LAST_UPDATED_TTL,
        )
        return result

    def _compute_list_last_updated(self, queryset):
        # Aggregate cheap : 1 SELECT MAX(updated_at) sur la table filtrée.
        return queryset.aggregate(m=Max("updated_at"))["m"]

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        last_updated = self._list_last_updated(queryset)
        query_part = request.META.get("QUERY_STRING", "") if self.etag_include_query else ""
        # Les compteurs peuvent changer sans toucher au updated_at de la taxonomie.
        # Réutiliser la version invalidée par les signaux évite de relire toute la liste.
        parts = (self.__class__.__name__, _CACHE_VERSION, last_updated, query_part)
        if self.etag_list_catalog_version:
            parts += (get_cache_version(ETAG_LIST_VERSION_KEY),)
        etag = _etag_from_parts(*parts)
        last_modified_epoch = int(last_updated.timestamp()) if last_updated else None

        not_modified = get_conditional_response(
            request, etag=etag, last_modified=last_modified_epoch
        )
        if not_modified is not None:
            not_modified["Cache-Control"] = self._cache_control_header()
            return not_modified

        response = super().list(request, *args, **kwargs)
        response["ETag"] = etag
        if last_updated:
            response["Last-Modified"] = http_date(last_updated.timestamp())
        response["Cache-Control"] = self._cache_control_header()
        return response

    def _instance_last_updated(self, instance):
        """Hook : permet aux sous-classes d'agréger l'updated_at de relations.

        Retourne le datetime à utiliser pour Last-Modified / ETag. Par défaut,
        c'est `instance.updated_at`. Une sous-classe (ex: GameViewSet) peut
        prendre le max avec ses relations pour invalider le cache quand
        une jointure change sans toucher l'instance principale.
        """
        return instance.updated_at

    def get_object(self):
        # Mémoïsation par-request : `retrieve()` ci-dessous appelle get_object()
        # une fois (calcul ETag) puis super().retrieve() en appelle une 2e fois
        # pour la sérialisation. Sans cache, les prefetches re-tournent (×2 le
        # nombre de queries). On stocke sur self qui est instancié par request.
        cached = getattr(self, "_cached_object", None)
        if cached is not None:
            return cached
        cached = super().get_object()
        self._cached_object = cached
        return cached

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        last_updated = self._instance_last_updated(instance) or instance.updated_at
        # Sur une fiche, les agrégats sont déjà chargés par get_object().
        aggregates = (getattr(instance, field) for field in self.etag_detail_fields)
        etag = _etag_from_parts(
            self.__class__.__name__, _CACHE_VERSION, instance.pk, last_updated, *aggregates
        )
        last_modified_epoch = int(last_updated.timestamp())

        not_modified = get_conditional_response(
            request, etag=etag, last_modified=last_modified_epoch
        )
        if not_modified is not None:
            not_modified["Cache-Control"] = self._cache_control_header()
            return not_modified

        response = super().retrieve(request, *args, **kwargs)
        response["ETag"] = etag
        response["Last-Modified"] = http_date(last_updated.timestamp())
        response["Cache-Control"] = self._cache_control_header()
        return response
