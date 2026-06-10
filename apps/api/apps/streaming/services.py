"""Services métier pour l'app streaming.

Sépare la logique d'orchestration (fetch + insert idempotent) de l'admin Django
pour rester testable sans RequestFactory.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from typing import ClassVar

import structlog
from catalogs.models import Game
from catalogs.serializers import GAME_LIST_PREFETCH, game_list_prefetch
from django.conf import settings
from django.db import transaction
from django.db.models import (
    Count,
    IntegerField,
    OuterRef,
    Prefetch,
    Q,
    QuerySet,
    Subquery,
    Sum,
)
from django.db.models.functions import Coalesce
from django.utils import timezone

from .models import Creator, Playlist, Video
from .youtube import MissingAPIKeyError, fetch_playlist_videos

logger = structlog.get_logger(__name__)

# `Video.order` est PositiveSmallIntegerField (max 32767). Une playlist YouTube
# en pratique ne dépasse jamais 5000 vidéos, mais on cap par sécurité.
_MAX_ORDER = 32767


@dataclass(frozen=True)
class ImportResult:
    """Résumé d'un import pour message flash admin.

    `total_fetched` = nombre brut d'items renvoyés par YouTube (importables +
    indisponibles), pas seulement les importables. Sémantiquement :
    `total_fetched == len(videos importables) + skipped_unavailable`, dont
    `created` + `skipped_duplicates` (+ youtube_id trop longs) sont des
    sous-ensembles des importables.
    """

    created: int
    skipped_duplicates: int
    skipped_unavailable: int
    total_fetched: int


@transaction.atomic
def import_playlist_videos(playlist: Playlist, youtube_playlist_id: str) -> ImportResult:
    """Pré-génère les Video d'une Playlist depuis l'API YouTube.

    Idempotent : si (playlist, youtube_id) existe déjà → skip silencieusement,
    ce qui préserve les éditions admin (titre éditorial, subtitle, etc).
    Dédoublonne aussi au sein du fetch : YouTube peut renvoyer le même videoId
    à plusieurs positions (créateur qui réinsère sa propre vidéo). Seule la
    1ʳᵉ occurrence est créée, les suivantes comptent comme skipped_duplicates.
    """
    api_key = settings.YOUTUBE_API_KEY
    if not api_key:
        raise MissingAPIKeyError("YOUTUBE_API_KEY n'est pas configurée.")

    result = fetch_playlist_videos(youtube_playlist_id, api_key)
    # Sérialise les imports concurrents de LA MÊME playlist : sans ce verrou, deux
    # imports simultanés lisent le même snapshot, génèrent le même `to_create` et
    # le 2e bulk_create heurte la contrainte UNIQUE (playlist, youtube_id) →
    # IntegrityError → 500. Le verrou est pris APRÈS le fetch réseau (lent) pour
    # ne pas immobiliser une ligne DB pendant l'appel YouTube ; le SELECT FOR
    # UPDATE force la lecture des données committées, donc `seen_ids` lu juste
    # après reflète l'import concurrent déjà terminé.
    Playlist.objects.select_for_update().get(pk=playlist.pk)
    seen_ids = set(playlist.videos.values_list("youtube_id", flat=True))

    to_create: list[Video] = []
    skipped_duplicates = 0
    for item in result["videos"]:
        youtube_id = item["youtube_id"]
        # Un ID plus long que le champ serait corrompu par un slice silencieux :
        # on l'ignore proprement plutôt que de stocker un youtube_id tronqué.
        if len(youtube_id) > Video.YOUTUBE_ID_MAX_LENGTH:
            logger.warning(
                "youtube_id_too_long",
                playlist_id=playlist.pk,
                youtube_id=youtube_id,
                max_length=Video.YOUTUBE_ID_MAX_LENGTH,
            )
            continue
        if youtube_id in seen_ids:
            skipped_duplicates += 1
            continue
        seen_ids.add(youtube_id)
        to_create.append(
            Video(
                playlist=playlist,
                youtube_id=youtube_id,
                title=f"Épisode {item['position']}"[:200],
                subtitle=item["title_yt"][:300],
                duration_seconds=item["duration_seconds"],
                thumbnail_url=item["thumbnail_url"][:500],
                order=min(item["position"], _MAX_ORDER),
            )
        )

    if to_create:
        Video.objects.bulk_create(to_create)

    return ImportResult(
        created=len(to_create),
        skipped_duplicates=skipped_duplicates,
        skipped_unavailable=result["skipped_unavailable"],
        # Brut réellement fetché = importables + indisponibles (privées/
        # supprimées/sans durée). `result["videos"]` est déjà filtré, d'où l'ajout
        # de `skipped_unavailable` pour refléter le total renvoyé par YouTube.
        total_fetched=len(result["videos"]) + result["skipped_unavailable"],
    )


class CreatorService:
    """Construit les querysets Creator hors du ViewSet (annotations stats,
    jeux couverts, échantillon de playlists). Les méthodes prennent des
    arguments explicites (pas de `self`/`request`) → testables sans HTTP."""

    @staticmethod
    def list_queryset(min_playlists: int | None = None) -> QuerySet[Creator]:
        """List creators + annotation `playlists_count` (visibles), filtrable
        par `min_playlists` (rangs creator de la home)."""
        playlists_count_sq = (
            Playlist.objects.filter(creator_id=OuterRef("pk"), is_visible=True)
            .values("creator_id")
            .annotate(c=Count("id"))
            .values("c")
        )
        qs = Creator.objects.annotate(
            playlists_count=Subquery(playlists_count_sq, output_field=IntegerField()),
        )
        if min_playlists is not None:
            qs = qs.filter(playlists_count__gte=min_playlists)
        return qs

    @staticmethod
    def retrieve_queryset() -> QuerySet[Creator]:
        """Detail creator + 4 stats agrégées (playlists, vidéos, durée totale,
        jeux uniques) via subqueries pour éviter le produit cartésien. Toutes
        filtrées sur `is_visible=True` pour cohérence avec PlaylistViewSet."""
        playlists_filter = Q(creator_id=OuterRef("pk"), is_visible=True)
        videos_filter = Q(playlist__creator_id=OuterRef("pk"), playlist__is_visible=True)

        playlists_count_sq = (
            Playlist.objects.filter(playlists_filter)
            .values("creator_id")
            .annotate(c=Count("id"))
            .values("c")
        )
        videos_count_sq = (
            Video.objects.filter(videos_filter)
            .values("playlist__creator_id")
            .annotate(c=Count("id"))
            .values("c")
        )
        total_duration_sq = (
            Video.objects.filter(videos_filter)
            .values("playlist__creator_id")
            .annotate(t=Sum("duration_seconds"))
            .values("t")
        )
        unique_games_count_sq = (
            Playlist.objects.filter(playlists_filter)
            .values("creator_id")
            .annotate(c=Count("game", distinct=True))
            .values("c")
        )

        return Creator.objects.annotate(
            playlists_count=Subquery(playlists_count_sq, output_field=IntegerField()),
            videos_count=Subquery(videos_count_sq, output_field=IntegerField()),
            total_duration_seconds=Subquery(total_duration_sq, output_field=IntegerField()),
            unique_games_count=Subquery(unique_games_count_sq, output_field=IntegerField()),
        )

    @staticmethod
    def games_for(creator_id: int) -> QuerySet[Game]:
        """Jeux uniques couverts par un creator (playlists visibles), triés
        alpha. Rendu par GameListSerializer → prefetch complet (cf.
        `GAME_LIST_PREFETCH`) pour éviter le N+1 par jeu."""
        return (
            Game.objects.filter(
                playlists__creator_id=creator_id,
                playlists__is_visible=True,
            )
            .distinct()
            .order_by("name")
            .prefetch_related(*GAME_LIST_PREFETCH)
        )

    @staticmethod
    def random_row_playlists(creator_id: int, limit: int) -> QuerySet[Playlist]:
        """Échantillon aléatoire (ORDER BY RAND()) de playlists visibles avec
        ≥1 vidéo. La 1ʳᵉ vidéo est prefetchée (`ordered_videos`) et le game est
        rendu par GameListSerializer → prefetch complet."""
        ordered_videos_qs = Video.objects.order_by("order", "id")
        return (
            Playlist.objects.filter(creator_id=creator_id, is_visible=True)
            .annotate(_video_count=Count("videos"))
            .filter(_video_count__gt=0)
            .select_related("game")
            .prefetch_related(
                *game_list_prefetch("game"),
                Prefetch("videos", queryset=ordered_videos_qs, to_attr="ordered_videos"),
            )
            .order_by("?")[:limit]
        )


class PlaylistService:
    """Querysets Playlist hors du ViewSet."""

    # Fenêtres d'engagement supportées par `trending_queryset` → nombre de jours.
    TRENDING_TIMEFRAMES: ClassVar[dict[str, int]] = {"week": 7, "month": 30}

    @staticmethod
    def trending_queryset(timeframe: str = "week") -> QuerySet[Playlist]:
        """Playlists visibles classées par engagement récent.

        Le score = nombre de `WatchSession` (distinctes) dont l'`updated_at`
        tombe dans la fenêtre `timeframe` (week=7j, month=30j), agrégé sur
        toutes les vidéos de la playlist. Seules les playlists avec ≥1 session
        récente remontent (`session_count > 0`) — pas de bruit « 0 vue ».
        Forme rendue par PlaylistRowSerializer : `game` (GameListSerializer) +
        1ʳᵉ vidéo prefetchée (`ordered_videos`) pour router la card → lecteur,
        sans N+1. Le slice (`[:N]`) est appliqué côté view.
        """
        days = PlaylistService.TRENDING_TIMEFRAMES.get(timeframe, 7)
        cutoff = timezone.now() - timedelta(days=days)
        ordered_videos_qs = Video.objects.order_by("order", "id")
        return (
            Playlist.objects.filter(is_visible=True)
            .annotate(
                session_count=Count(
                    "videos__watch_sessions",
                    filter=Q(videos__watch_sessions__updated_at__gte=cutoff),
                    distinct=True,
                )
            )
            .filter(session_count__gt=0)
            .select_related("game")
            .prefetch_related(
                *game_list_prefetch("game"),
                Prefetch("videos", queryset=ordered_videos_qs, to_attr="ordered_videos"),
            )
            .order_by("-session_count", "-created_at")
        )

    @staticmethod
    def row_playlists_by_ids(playlist_ids: list[int]) -> list[Playlist]:
        """Réhydrate des playlists (forme row : game + 1ʳᵉ vidéo) depuis une liste
        d'ids, en PRÉSERVANT l'ordre fourni et SANS l'agrégation d'engagement.

        Sert à servir un classement `trending` mis en cache (la liste d'ids
        ordonnée) : l'ordre est déjà décidé, il ne reste qu'à charger les
        relations de rendu (mêmes prefetch que `trending_queryset`). Re-filtre
        `is_visible=True` pour qu'une playlist masquée entre la mise en cache et
        la lecture disparaisse du classement."""
        if not playlist_ids:
            return []
        ordered_videos_qs = Video.objects.order_by("order", "id")
        by_id = {
            p.id: p
            for p in (
                Playlist.objects.filter(id__in=playlist_ids, is_visible=True)
                .select_related("game")
                .prefetch_related(
                    *game_list_prefetch("game"),
                    Prefetch("videos", queryset=ordered_videos_qs, to_attr="ordered_videos"),
                )
            )
        }
        return [by_id[pid] for pid in playlist_ids if pid in by_id]

    @staticmethod
    def visible_queryset() -> QuerySet[Playlist]:
        """Playlists visibles uniquement (invisibles → absentes de la list ET
        404 sur le détail). `game` rendu par GameListSerializer → prefetch
        complet. `total_duration_seconds` annoté pour `?ordering=`."""
        return (
            Playlist.objects.filter(is_visible=True)
            .select_related("creator", "game")
            .prefetch_related(
                "videos",
                *game_list_prefetch("game"),
            )
            # Annotation utilisée *uniquement* pour `?ordering=total_duration_seconds` ;
            # le serializer expose `videos_total_seconds` via prefetch (zéro query).
            # Coalesce(..., 0) : sans vidéo, Sum() renvoie NULL et casserait le tri
            # ASC (NULL en tête sur MariaDB) → on force 0 pour un ordering cohérent.
            .annotate(total_duration_seconds=Coalesce(Sum("videos__duration_seconds"), 0))
        )
