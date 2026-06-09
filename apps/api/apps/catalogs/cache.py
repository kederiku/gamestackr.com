"""Mixin DRF pour ajouter ETag + Cache-Control aux endpoints catalog.

Le navigateur (et un éventuel reverse-proxy) gardent la réponse en cache pendant
`max-age` secondes. Au-delà, le client revalide avec `If-None-Match` : on
court-circuite avec 304 (body vide) AVANT de sérialiser, via
`django.utils.cache.get_conditional_response`.
"""

from __future__ import annotations

import hashlib
import logging
import time
from collections.abc import Callable
from typing import Any, ClassVar
from urllib.parse import parse_qsl, urlencode

from django.core.cache import cache
from django.db.models import Max
from django.utils.cache import get_conditional_response
from django.utils.http import http_date, quote_etag
from redis.exceptions import RedisError

logger = logging.getLogger(__name__)

# Exceptions levées quand le backend de cache (Redis) est injoignable. On les
# capture précisément au lieu d'un `except Exception` fourre-tout qui masquerait
# des bugs (KeyError, TypeError…) :
#   - RedisError : base de toutes les erreurs client django-redis / redis-py
#     (dont ConnectionError, TimeoutError côté redis) ;
#   - OSError    : erreurs socket bas niveau, et surclasse des builtins
#     ConnectionError / TimeoutError (ce que lèvent les tests "backend down").
_CACHE_BACKEND_ERRORS = (RedisError, OSError)


def _safe_cache_get(key: str) -> Any:
    """`cache.get()` qui ne propage pas une panne du backend (Redis down,
    timeout, etc.). Le cache est best-effort : on retourne None comme si
    c'était un miss et le caller fallback sur la DB.

    Sans ce wrapper, une coupure Redis ferait planter toutes les requêtes
    qui passent par le cache (signals invalidation au post_save → pas de
    save() possible, app entière HS)."""
    try:
        return cache.get(key)
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.get(%s) failed: %s", key, exc)
        return None


def _safe_cache_set(key: str, value: Any, *, timeout: int | None = None) -> None:
    """`cache.set()` qui ne propage pas une panne du backend.
    Cf. `_safe_cache_get` pour la rationale."""
    try:
        cache.set(key, value, timeout=timeout)
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.set(%s) failed: %s", key, exc)


def _safe_cache_delete(key: str) -> None:
    try:
        cache.delete(key)
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.delete(%s) failed: %s", key, exc)


def _safe_cache_add(key: str, value: Any, *, timeout: int) -> bool:
    """`cache.add()` (set-if-absent, atomique côté Redis) résilient au backend.

    Retourne True si la clé a été posée (on a gagné le verrou), False sinon
    (clé déjà présente OU backend HS). En cas de panne Redis, retourner False
    fait fallback chaque appelant sur un recompute direct : pas de stampede
    évité mais comportement correct (jamais de valeur manquante)."""
    try:
        return bool(cache.add(key, value, timeout))
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("cache.add(%s) failed: %s", key, exc)
        return False


# Paramètres du verrou anti-stampede (cf. cached_or_compute_with_lock).
_STAMPEDE_LOCK_TTL = 30  # s — sécurité si le gagnant meurt avant de set la valeur
_STAMPEDE_WAIT_TOTAL = 3.0  # s — budget max d'attente côté perdants du verrou
_STAMPEDE_WAIT_STEP = 0.05  # s — granularité du polling cache


def cached_or_compute_with_lock(
    cache_key: str,
    compute: Callable[[], Any],
    *,
    ttl: int,
    lock_key: str | None = None,
) -> Any:
    """Lit `cache_key` ; sur miss, un seul appelant recompute (verrou Redis court).

    Protège contre le cache stampede : après invalidation d'une valeur chère à
    recalculer (sitemap 9 queries plein-table, year_range Min/Max), N requêtes
    concurrentes recalculeraient toutes en même temps. Ici le gagnant du verrou
    (`cache.add`, atomique) recompute et set la valeur ; les perdants attendent
    brièvement puis relisent le cache.

    Garantie de correction : si l'attente expire (gagnant lent / Redis HS), le
    perdant recompute lui-même → jamais de valeur manquante, au pire un calcul
    redondant ponctuel.
    """
    cached = _safe_cache_get(cache_key)
    if cached is not None:
        return cached

    lock_key = lock_key or f"{cache_key}:lock"
    if _safe_cache_add(lock_key, "1", timeout=_STAMPEDE_LOCK_TTL):
        try:
            value = compute()
            _safe_cache_set(cache_key, value, timeout=ttl)
            return value
        finally:
            _safe_cache_delete(lock_key)

    # Perdant du verrou : on attend que le gagnant publie la valeur, en relisant
    # le cache. Budget d'attente borné → on ne bloque jamais indéfiniment.
    deadline = time.monotonic() + _STAMPEDE_WAIT_TOTAL
    while time.monotonic() < deadline:
        time.sleep(_STAMPEDE_WAIT_STEP)
        cached = _safe_cache_get(cache_key)
        if cached is not None:
            return cached
    # Timeout : le gagnant n'a pas (encore) publié → on recompute soi-même.
    return compute()


# Sentinel pour distinguer "cache hit avec valeur None" vs "cache miss" :
# Django `cache.get()` retourne None dans les deux cas. On encode None via
# une chaîne dédiée et on convertit au retour.
_LIST_LAST_UPDATED_TTL = 60  # secondes
_NONE_SENTINEL = "__none__"

# Préfixe commun aux clés de cache "ETag list" — exposé pour que les signals
# d'invalidation puissent purger tout le bucket d'un coup.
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

# Cache des sitemaps rendus. Le sitemap est désormais un INDEX + des enfants
# paginés (cf. catalogs/sitemap.py) → plusieurs entrées de cache sous le préfixe
# commun `sitemap:` (index = `sitemap:index`, enfants = `sitemap:<section>:<page>`).
# Le préfixe permet une purge en bloc (`invalidate_sitemap_cache`). Browser/CDN
# cache 1h en sortie ; backend 24h, invalidé par signal sur tout changement
# catalogs/streaming.
SITEMAP_KEY_PREFIX = "sitemap:"
SITEMAP_INDEX_KEY = "sitemap:index"
SITEMAP_TTL = 86400  # 24h


def invalidate_list_etag_cache() -> None:
    """Purge toutes les entrées `etag:list:*` du cache.

    Appelé par les signals post_save/delete des modèles catalogs/streaming
    pour que l'ETag d'une liste change immédiatement quand une donnée bouge
    (sinon le client reçoit un 304 stale jusqu'à expiration de la TTL).

    Utilise `delete_pattern` (spécifique django-redis). Avec LocMemCache
    (tests) on tombe back sur `cache.clear()` qui purge tout le cache —
    acceptable en tests, et la suppression scoped n'est de toute façon pas
    critique en mode local.

    Best-effort : si Redis tombe, on log et on continue. Sans ça, un Redis
    HS ferait planter tous les `save()` de modèles catalogs/streaming
    (ce signal tourne dans le path `post_save`).
    """
    try:
        if hasattr(cache, "delete_pattern"):
            cache.delete_pattern(f"{ETAG_LIST_KEY_PREFIX}*")
        else:  # pragma: no cover — fallback test/LocMem
            cache.clear()
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("invalidate_list_etag_cache failed: %s", exc)


def invalidate_region_groups_cache() -> None:
    _safe_cache_delete(REGION_GROUPS_CACHE_KEY)


def invalidate_year_range_cache() -> None:
    _safe_cache_delete(GAME_YEAR_RANGE_CACHE_KEY)


def invalidate_sitemap_cache() -> None:
    """Purge toutes les entrées `sitemap:*` (index + enfants paginés).

    Même stratégie que `invalidate_list_etag_cache` : `delete_pattern`
    (django-redis) en prod, fallback `cache.clear()` avec LocMemCache (tests).
    Best-effort : un Redis HS ne doit pas faire planter le `save()` qui déclenche
    le signal d'invalidation."""
    try:
        if hasattr(cache, "delete_pattern"):
            cache.delete_pattern(f"{SITEMAP_KEY_PREFIX}*")
        else:  # pragma: no cover — fallback test/LocMem
            cache.clear()
    except _CACHE_BACKEND_ERRORS as exc:
        logger.warning("invalidate_sitemap_cache failed: %s", exc)


def get_region_groups_by_hash() -> dict[str, int]:
    """Map {countries_hash → RegionGroup.pk}, cachée en Redis.

    Retourne juste les pk (pas les instances) pour rester sérializable dans le
    cache et garder la mémoire bornée même si la table grossit.

    Si Redis est down, `_safe_cache_get` retourne None → fallback DB direct,
    `_safe_cache_set` no-op → l'app continue de fonctionner (juste plus lente).
    """
    cached = _safe_cache_get(REGION_GROUPS_CACHE_KEY)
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

    _safe_cache_set(REGION_GROUPS_CACHE_KEY, by_hash, timeout=_REGION_GROUPS_TTL)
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
_CACHE_VERSION = 11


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
        cache_key = f"{ETAG_LIST_KEY_PREFIX}{self.__class__.__name__}:{query}"
        cached = _safe_cache_get(cache_key)
        if cached is not None:
            return None if cached == _NONE_SENTINEL else cached

        result = self._compute_list_last_updated(queryset)
        _safe_cache_set(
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
        etag = _etag_from_parts(self.__class__.__name__, _CACHE_VERSION, last_updated, query_part)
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
        etag = _etag_from_parts(self.__class__.__name__, _CACHE_VERSION, instance.pk, last_updated)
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
