"""Callback du dashboard admin (référencé par UNFOLD["DASHBOARD_CALLBACK"]).

Enrichit le contexte du template `templates/admin/index.html` avec les stats
métier. Mis en cache Redis 2 min pour éviter de réquêter à chaque refresh."""

from datetime import timedelta

from django.core.cache import cache
from django.db.models import Count, Q
from django.urls import reverse
from django.utils import timezone

_CACHE_KEY = "admin:dashboard:v1"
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

    seven_days_ago = timezone.now() - timedelta(days=7)
    thirty_days_ago = timezone.now() - timedelta(days=30)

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
