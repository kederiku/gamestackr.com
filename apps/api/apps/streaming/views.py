from catalogs.models import Game
from catalogs.serializers import GameListSerializer
from django.db.models import Count, IntegerField, OuterRef, Prefetch, Q, QuerySet, Subquery, Sum
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .filters import PlaylistFilter
from .models import Creator, Playlist, Video
from .serializers import (
    CreatorSerializer,
    PlaylistRowSerializer,
    PlaylistSerializer,
    VideoSerializer,
)

# Rangs creator de la home : nombre de playlists tirées aléatoirement par
# `row_playlists`. Défaut volontairement bas (une rangée), plafonné pour borner
# le coût du ORDER BY RAND() même si un client demande un `limit` élevé.
ROW_PLAYLISTS_DEFAULT_LIMIT = 15
ROW_PLAYLISTS_MAX_LIMIT = 25


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter(
                name="min_playlists",
                type=OpenApiTypes.INT,
                location=OpenApiParameter.QUERY,
                description=(
                    "Filtre les creators ayant au moins N playlists visibles. "
                    "Utilisé par les rangs creator de la home (seuil 15)."
                ),
                required=False,
            ),
        ],
    ),
)
class CreatorViewSet(
    mixins.RetrieveModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Creator.objects.all()
    serializer_class = CreatorSerializer
    permission_classes = (AllowAny,)
    lookup_field = "slug"
    filter_backends = (SearchFilter, OrderingFilter)
    search_fields = ("name",)
    ordering_fields = ("name", "created_at")
    ordering = ("name",)

    def get_queryset(self) -> QuerySet[Creator]:
        # Sur retrieve uniquement : annote 4 stats agrégées (playlists,
        # vidéos, durée totale, jeux uniques couverts). Toutes via subqueries
        # pour éviter le produit cartésien — un Count direct sur
        # `playlists__videos` combiné avec un Count direct sur `playlists`
        # gonflerait les compteurs (chaque playlist x chaque video).
        # Les playlists invisibles (is_visible=False) sont filtrées partout
        # pour cohérence avec PlaylistViewSet.
        if self.action == "list":
            # On annote `playlists_count` (visible only) pour permettre le
            # filtre `?min_playlists=<n>` consommé par les rangs creator de
            # la home. Subquery pour éviter le produit cartésien si plus tard
            # on annote d'autres stats sur la list.
            playlists_count_sq = (
                Playlist.objects.filter(creator_id=OuterRef("pk"), is_visible=True)
                .values("creator_id")
                .annotate(c=Count("id"))
                .values("c")
            )
            qs = Creator.objects.annotate(
                playlists_count=Subquery(playlists_count_sq, output_field=IntegerField()),
            )
            min_playlists = self.request.query_params.get("min_playlists")
            if min_playlists is not None:
                try:
                    threshold = int(min_playlists)
                except ValueError:
                    threshold = 0
                qs = qs.filter(playlists_count__gte=threshold)
            return qs

        if self.action != "retrieve":
            return Creator.objects.all()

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

    @extend_schema(
        # Action plate (non paginée) — on déclare explicitement
        # `many=True, paginate=False` via `PolymorphicProxySerializer`
        # n'est pas dispo ici, mais l'astuce historique drf-spectacular est
        # d'utiliser `OpenApiTypes.OBJECT[]` ou de typer la liste via la
        # syntaxe inline-array. Ici on utilise la forme standard documentée
        # qui produit un `type: array, items: GameList`.
        responses={200: GameListSerializer(many=True)},
    )
    @action(detail=True, methods=["get"], url_path="games", pagination_class=None)
    def games(self, request, slug: str | None = None) -> Response:
        """Liste des jeux uniques couverts par le créateur.

        Sert d'index local pour l'autocomplete de filtrage de la fiche
        créateur côté front (cf. CreatorPlaylistsSection). Sorti à part de
        la liste paginée des playlists pour ne pas dépendre de la
        pagination — l'autocomplete doit voir tous les jeux dès le mount.
        Trie alpha (collation par défaut MySQL/MariaDB suffit ici).
        Filtré sur is_visible=True pour cohérence avec PlaylistViewSet.
        """
        creator = get_object_or_404(Creator.objects.only("id"), slug=slug)
        games_qs = (
            Game.objects.filter(
                playlists__creator_id=creator.id,
                playlists__is_visible=True,
            )
            .distinct()
            .order_by("name")
            # GameListSerializer lit genres / assets / releases.platform /
            # age_ratings → prefetch complet sinon N+1 par jeu (l'autocomplete
            # peut renvoyer des dizaines de jeux).
            .prefetch_related(
                "genres",
                "assets",
                "releases__platform",
                "age_ratings__age_rating__organization",
            )
        )
        serializer = GameListSerializer(games_qs, many=True, context={"request": request})
        return Response(serializer.data)

    @extend_schema(
        parameters=[
            OpenApiParameter(
                name="limit",
                type=OpenApiTypes.INT,
                location=OpenApiParameter.QUERY,
                description=(
                    f"Nombre max de playlists renvoyées "
                    f"(default {ROW_PLAYLISTS_DEFAULT_LIMIT}, max {ROW_PLAYLISTS_MAX_LIMIT})."
                ),
                required=False,
            ),
        ],
        responses={200: PlaylistRowSerializer(many=True)},
    )
    @action(detail=True, methods=["get"], url_path="row-playlists", pagination_class=None)
    def row_playlists(self, request, slug: str | None = None) -> Response:
        """Échantillon aléatoire de playlists d'un créateur pour les rangs home.

        Renvoie un tirage random (ORDER BY RAND() en MariaDB) limité à `limit`
        playlists visibles ayant au moins 1 vidéo. Forme slim (cf.
        PlaylistRowSerializer) : juste de quoi rendre une card jeu cliquable
        vers la 1ʳᵉ vidéo (`/playlists/:id/videos/:youtubeId`).

        L'aléatoire est volontairement côté serveur (et non par shuffle front
        sur une page list) pour rester cohérent même si le creator a 500
        playlists — pas la peine de fetch toute la liste pour en garder 15.
        """
        creator = get_object_or_404(Creator.objects.only("id"), slug=slug)
        try:
            limit = int(request.query_params.get("limit", ROW_PLAYLISTS_DEFAULT_LIMIT))
        except ValueError:
            limit = ROW_PLAYLISTS_DEFAULT_LIMIT
        limit = max(1, min(limit, ROW_PLAYLISTS_MAX_LIMIT))

        ordered_videos_qs = Video.objects.order_by("order", "id")
        playlists_qs = (
            Playlist.objects.filter(creator_id=creator.id, is_visible=True)
            .annotate(_video_count=Count("videos"))
            .filter(_video_count__gt=0)
            .select_related("game")
            .prefetch_related(
                # `game` est rendu par GameListSerializer (cf. PlaylistRowSerializer)
                # → prefetch des mêmes relations que la list playlists pour éviter
                # un N+1 par playlist sur ce hot path (rangs creator de la home).
                "game__genres",
                "game__assets",
                "game__releases__platform",
                "game__age_ratings__age_rating__organization",
                Prefetch("videos", queryset=ordered_videos_qs, to_attr="ordered_videos"),
            )
            .order_by("?")[:limit]
        )

        serializer = PlaylistRowSerializer(playlists_qs, many=True, context={"request": request})
        return Response(serializer.data)


class PlaylistViewSet(
    mixins.RetrieveModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """Playlists endpoint.

    Le payload inclut le tableau `videos` complet (preserve la compat front qui
    affiche tout l'accordion en list). Pour les playlists ultra-longues (>200
    épisodes), le frontend devrait basculer vers l'action paginée `videos` ;
    `videos_count` et `videos_total_seconds` sont exposés pour afficher les
    totaux corrects sans parcourir l'array.
    """

    # Les playlists désactivées (`is_visible=False`) sont filtrées dès le
    # queryset de base : invisibles dans la list ET 404 sur le détail (cf.
    # decision : préserver les bookmarks n'est pas voulu, on cache complètement).
    # L'admin Django n'utilise pas ce queryset → reste tout visible.
    queryset = (
        Playlist.objects.filter(is_visible=True)
        .select_related("creator", "game")
        .prefetch_related(
            "videos",
            # `game` est sérialisé par GameListSerializer → mêmes relations que
            # la list /v1/games/ : genres, assets, releases.platform (pour
            # `platforms`) et age_ratings (pour `primary_age_rating`). Sans
            # releases/age_ratings : N+1 par playlist. `franchises` n'est PAS
            # exposé par GameListSerializer → inutile de le prefetch.
            "game__genres",
            "game__assets",
            "game__releases__platform",
            "game__age_ratings__age_rating__organization",
        )
        # Annotation utilisée *uniquement* pour le `?ordering=total_duration_seconds` —
        # le serializer expose `videos_total_seconds` via prefetch (zéro query).
        # La double comptabilité est volontaire : annot pour SQL ORDER BY, prefetch
        # pour la sérialisation. La jointure SUM ne pollue pas le prefetch (query
        # séparée).
        .annotate(total_duration_seconds=Sum("videos__duration_seconds"))
    )
    serializer_class = PlaylistSerializer
    permission_classes = (AllowAny,)
    filter_backends = (DjangoFilterBackend, OrderingFilter)
    filterset_class = PlaylistFilter
    # Ordering :
    # - `name`               : nom de la playlist (legacy)
    # - `created_at`         : récents en 1er via `-created_at` (default)
    # - `game__name`         : A→Z par nom du jeu (utilisé sur fiche créateur)
    # - `total_duration_seconds` : par durée totale cumulée
    ordering_fields = ("name", "created_at", "game__name", "total_duration_seconds")
    ordering = ("-created_at",)

    @action(detail=True, methods=["get"], url_path="videos")
    def videos(self, request, pk: int | None = None) -> Response:
        """Liste paginée des vidéos d'une playlist.

        Permet aux clients de consommer une playlist longue (200+ épisodes)
        sans charger toute la liste d'un coup. Utilise la pagination par défaut
        de DRF (PageNumberPagination, PAGE_SIZE=20).

        Cascade visibilité : on filtre par `playlist__is_visible=True` pour
        garantir le 404 sur les vidéos d'une playlist désactivée (sinon le
        client pourrait deviner l'id playlist et consulter ses vidéos).
        """
        playlist = get_object_or_404(Playlist.objects.only("id").filter(is_visible=True), pk=pk)
        qs = playlist.videos.all().order_by("order", "id")
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = VideoSerializer(page, many=True, context={"request": request})
            return self.get_paginated_response(serializer.data)
        serializer = VideoSerializer(qs, many=True, context={"request": request})
        return Response(serializer.data)
