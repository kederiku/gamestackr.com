"""Callback du dashboard admin (référencé par UNFOLD["DASHBOARD_CALLBACK"]).

Enrichit le contexte du template `templates/admin/index.html` avec les stats
métier. Mis en cache Redis 2 min pour éviter de réquêter à chaque refresh."""

import json
from datetime import UTC, timedelta

from django.core.cache import cache
from django.db.models import Count, Q
from django.db.models.functions import TruncMonth
from django.urls import reverse
from django.utils import timezone

# `TruncMonth` sans `tzinfo` génère côté SQL un `CONVERT_TZ(field, '+00:00',
# settings.TIME_ZONE)` (ex: 'Europe/Paris'). Sur les hébergements MySQL/MariaDB
# où les tables `mysql.time_zone*` ne sont pas chargées (cas o2switch shared),
# `CONVERT_TZ()` retourne NULL → ValueError au fetch (« Database returned an
# invalid datetime value... »). On bucketise donc en UTC : pas de CONVERT_TZ
# nécessaire. Décalage tolérable (1-2h à minuit) pour des stats mensuelles.
_DASHBOARD_BUCKET_TZ = UTC

_CACHE_KEY = "admin:dashboard:v2"  # bump : invalidation cache après fix tz
_CACHE_TTL = 120  # 2 min — assez court pour rester frais, assez long pour batcher les refresh


def dashboard_callback(request, context):
    """Injecte les stats métier dans le contexte du dashboard admin unfold."""
    context.update(_get_stats())
    return context


def _get_stats() -> dict:
    cached = cache.get(_CACHE_KEY)
    if cached is not None:
        return cached
    stats = _compute_stats()
    cache.set(_CACHE_KEY, stats, timeout=_CACHE_TTL)
    return stats


def _compute_stats() -> dict:
    # Imports locaux : évite de charger les modèles avant la fin du setup Django.
    from catalogs.models import Asset, AssetVariantStatus, Game, GameRelease, ReleaseAsset
    from streaming.models import Playlist, Video

    now = timezone.now()
    seven_days_ago = now - timedelta(days=7)
    thirty_days_ago = now - timedelta(days=30)
    twelve_months_ago = now - timedelta(days=365)
    six_months_ago = now - timedelta(days=180)

    # Catalog : 1 query agrégée par groupe de stats.
    games_by_category = dict(
        Game.objects.values_list("category").annotate(n=Count("id")).values_list("category", "n")
    )
    games_by_status = dict(
        Game.objects.values_list("status").annotate(n=Count("id")).values_list("status", "n")
    )
    games_total = sum(games_by_category.values())

    releases_aggr = GameRelease.objects.aggregate(
        total=Count("id"),
        recent=Count("id", filter=Q(created_at__gte=seven_days_ago)),
    )

    # Médias : groupement par variants_status + flag "stale" (pending depuis > 1h).
    asset_status = dict(
        Asset.objects.values_list("variants_status")
        .annotate(n=Count("id"))
        .values_list("variants_status", "n")
    )
    release_asset_status = dict(
        ReleaseAsset.objects.values_list("variants_status")
        .annotate(n=Count("id"))
        .values_list("variants_status", "n")
    )

    pending_total = asset_status.get(AssetVariantStatus.PENDING, 0) + release_asset_status.get(
        AssetVariantStatus.PENDING, 0
    )
    failed_total = asset_status.get(AssetVariantStatus.FAILED, 0) + release_asset_status.get(
        AssetVariantStatus.FAILED, 0
    )

    # Streaming : compte simple + récent.
    playlists_total = Playlist.objects.count()
    videos_aggr = Video.objects.aggregate(
        total=Count("id"),
        recent=Count("id", filter=Q(created_at__gte=thirty_days_ago)),
    )

    # Charts : agrégés par mois côté DB (TruncMonth) → 1 query / chart.
    # `tzinfo=UTC` indispensable sur MariaDB sans tz tables système chargées
    # (cf. _DASHBOARD_BUCKET_TZ docstring).
    releases_by_month = list(
        GameRelease.objects.filter(created_at__gte=twelve_months_ago)
        .annotate(month=TruncMonth("created_at", tzinfo=_DASHBOARD_BUCKET_TZ))
        .values("month")
        .annotate(n=Count("id"))
        .order_by("month")
    )
    videos_by_month = list(
        Video.objects.filter(created_at__gte=six_months_ago)
        .annotate(month=TruncMonth("created_at", tzinfo=_DASHBOARD_BUCKET_TZ))
        .values("month")
        .annotate(n=Count("id"))
        .order_by("month")
    )

    releases_chart = json.dumps(
        {
            "labels": [r["month"].strftime("%b %Y") for r in releases_by_month],
            "datasets": [
                {
                    "label": "Releases créées",
                    "data": [r["n"] for r in releases_by_month],
                    "backgroundColor": "var(--color-primary-500)",
                    "borderRadius": 4,
                }
            ],
        }
    )
    videos_chart = json.dumps(
        {
            "labels": [r["month"].strftime("%b %Y") for r in videos_by_month],
            "datasets": [
                {
                    "label": "Vidéos importées",
                    "data": [r["n"] for r in videos_by_month],
                    "borderColor": "var(--color-primary-500)",
                    "backgroundColor": "var(--color-primary-100)",
                    "tension": 0.3,
                    "fill": True,
                }
            ],
        }
    )

    return {
        "ds_games_total": games_total,
        "ds_games_by_category": games_by_category,
        "ds_games_by_status": games_by_status,
        "ds_releases_total": releases_aggr["total"],
        "ds_releases_recent_7d": releases_aggr["recent"],
        "ds_assets_pending": pending_total,
        "ds_assets_failed": failed_total,
        "ds_assets_total": sum(asset_status.values()) + sum(release_asset_status.values()),
        "ds_playlists_total": playlists_total,
        "ds_videos_total": videos_aggr["total"],
        "ds_videos_recent_30d": videos_aggr["recent"],
        "ds_releases_chart": releases_chart,
        "ds_videos_chart": videos_chart,
        "ds_recent_activity": _recent_activity(),
        # Quick links pour les cards d'action.
        "ds_links": {
            "assets_pending": (
                reverse("admin:catalogs_asset_changelist")
                + f"?variants_status__exact={AssetVariantStatus.PENDING}"
            ),
            "assets_failed": (
                reverse("admin:catalogs_asset_changelist")
                + f"?variants_status__exact={AssetVariantStatus.FAILED}"
            ),
            "games_no_description": reverse("admin:catalogs_game_changelist") + "?description=",
        },
    }


def _recent_activity(limit: int = 20) -> list[dict]:
    """Aggrège les N derniers changements de tous les modèles trackés par
    django-simple-history (Game, GameRelease, Asset, ReleaseAsset).

    On fait N requêtes ciblées (limit chacune) puis on fusionne en Python.
    Évite un UNION ALL SQL verbeux sur des tables Historical* qui n'ont pas
    forcément les mêmes colonnes. N fois LIMIT N + tri Python = << 100 microseconds.
    """
    from catalogs.models import (
        AgeRating,
        Asset,
        Company,
        ContentDescriptor,
        Franchise,
        Game,
        GameRelease,
        Genre,
        Platform,
        RatingOrganization,
        ReleaseAsset,
        Tag,
    )

    # (Modèle, fonction de label) — la fn reçoit l'instance Historical* et doit
    # produire un libellé court. Robuste au cas où la FK est NULL (release
    # supprimée par exemple).
    sources = [
        # Cœur métier (entités riches)
        (Game, lambda h: f"Game « {h.name} »"),
        (GameRelease, lambda h: f"Release « {h.game} » — {h.platform}"),
        (Asset, lambda h: f"Asset {h.get_type_display()} — « {h.game} »"),
        (ReleaseAsset, lambda h: f"Cover {h.get_type_display()} — « {h.release} »"),
        # Taxonomies & référentiels (rarement modifiés mais critiques)
        (Genre, lambda h: f"Genre « {h.name} »"),
        (Franchise, lambda h: f"Franchise « {h.name} »"),
        (Tag, lambda h: f"Tag « {h.name} »"),
        (Company, lambda h: f"Company « {h.name} »"),
        (Platform, lambda h: f"Platform « {h.name} »"),
        # Classifications
        (RatingOrganization, lambda h: f"Rating org « {h.code} »"),
        (AgeRating, lambda h: f"Age rating « {h.label or h.code} »"),
        (ContentDescriptor, lambda h: f"Content descriptor « {h.label} »"),
    ]

    items: list[dict] = []
    for Model, label_fn in sources:
        manager = Model.history.select_related("history_user")
        for h in manager.order_by("-history_date")[:limit]:
            try:
                label = label_fn(h)
            except Exception:
                # FK orpheline (objet parent supprimé) → fallback minimal.
                label = f"{Model.__name__} #{h.id}"
            items.append(
                {
                    "label": label,
                    "date": h.history_date,
                    "user": h.history_user.get_username() if h.history_user else "système",
                    "type": h.history_type,  # +, ~, -
                    "reason": h.history_change_reason or "",
                    "url": reverse(
                        f"admin:{Model._meta.app_label}_{Model._meta.model_name}_history",
                        args=[h.id],
                    ),
                }
            )

    items.sort(key=lambda x: x["date"], reverse=True)
    return items[:limit]
