from catalogs.cache import cached_or_compute_with_lock
from catalogs.serializers import GameListSerializer
from django.db.models import QuerySet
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
from .models import Creator, Playlist
from .serializers import (
    CreatorSerializer,
    PlaylistRowSerializer,
    PlaylistSerializer,
    VideoSerializer,
)
from .services import CreatorService, PlaylistService

# Rangs creator de la home : nombre de playlists tirées aléatoirement par
# `row_playlists`. Défaut volontairement bas (une rangée), plafonné pour borner
# le coût du ORDER BY RAND() même si un client demande un `limit` élevé.
ROW_PLAYLISTS_DEFAULT_LIMIT = 15
ROW_PLAYLISTS_MAX_LIMIT = 25

# Nombre de playlists renvoyées par la row « Tendances » de la home. Fixe
# (non paramétrable côté client) : c'est une rangée éditoriale, pas une liste.
TRENDING_LIMIT = 12

# Cache du classement trending. On ne met en cache que la LISTE D'IDS ORDONNÉE
# (request-indépendante) — pas le payload sérialisé, qui porte des URLs absolues
# spécifiques à la requête. Le coût évité est l'agrégation `Count` sur
# `videos__watch_sessions` (∝ sessions × visiteurs), pas la sérialisation. TTL
# court : la row est éditoriale/approximative, 10 min de fraîcheur suffisent.
# En prod (Redis), l'entrée expire d'elle-même (pas d'invalidation par signal —
# voulu : un classement « tendances » n'a pas besoin d'être à la seconde).
TRENDING_CACHE_KEY_PREFIX = "streaming:trending:"
TRENDING_CACHE_TTL = 600  # 10 min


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
        # La logique d'annotation (stats agrégées, filtres) vit dans
        # CreatorService — la view ne fait que lire les query_params et router
        # vers le bon queryset selon l'action.
        if self.action == "list":
            raw = self.request.query_params.get("min_playlists")
            threshold: int | None = None
            if raw is not None:
                try:
                    threshold = int(raw)
                except ValueError:
                    threshold = 0
            return CreatorService.list_queryset(threshold)
        if self.action == "retrieve":
            return CreatorService.retrieve_queryset()
        return Creator.objects.all()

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
        games_qs = CreatorService.games_for(creator.id)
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

        playlists_qs = CreatorService.random_row_playlists(creator.id, limit)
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

    # Le queryset de base (filtre is_visible + prefetch + annotation pour
    # l'ordering) vit dans PlaylistService.visible_queryset(). `queryset` reste
    # défini (forme minimale) pour l'introspection routeur/schéma, mais
    # get_queryset() fournit le queryset réel.
    queryset = Playlist.objects.all()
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

    def get_queryset(self) -> QuerySet[Playlist]:
        return PlaylistService.visible_queryset()

    @extend_schema(
        parameters=[
            OpenApiParameter(
                name="timeframe",
                type=OpenApiTypes.STR,
                location=OpenApiParameter.QUERY,
                enum=["week", "month"],
                description=(
                    "Fenêtre d'engagement : 'week' (défaut, 7 jours) ou 'month' "
                    "(30 jours). Toute autre valeur retombe sur 'week'."
                ),
                required=False,
            ),
        ],
        responses={200: PlaylistRowSerializer(many=True)},
    )
    @action(detail=False, methods=["get"], url_path="trending", pagination_class=None)
    def trending(self, request) -> Response:
        """Playlists les plus regardées récemment (engagement watch-history).

        Alimente la row « Tendances » de la home et donne aux answer-engines un
        signal de popularité (le catalogue n'en exposait aucun). Forme slim
        identique à `row-playlists` (PlaylistRowSerializer) : la card route vers
        la 1ʳᵉ vidéo de la playlist. Non paginée, plafonnée à `TRENDING_LIMIT`.
        """
        # NB : le détail du cache reste un commentaire interne (PAS le docstring) —
        # drf-spectacular utilise le docstring comme description d'opération
        # OpenAPI, et un détail d'implémentation n'a pas à fuiter dans le schéma
        # public (sinon drift api-types). Le classement (agrégation d'engagement,
        # chère) est mis en cache sous forme de liste d'ids ordonnée (verrou
        # anti-stampede + dégradation gracieuse si Redis tombe, cf.
        # `cached_or_compute_with_lock`), puis réhydraté par requête pour des URLs
        # absolues correctes.
        timeframe = request.query_params.get("timeframe", "week")
        # Clé de cache normalisée : toute valeur hors {week, month} retombe sur
        # 'week' (cohérent avec PlaylistService.trending_queryset).
        cache_timeframe = "month" if timeframe == "month" else "week"
        cache_key = f"{TRENDING_CACHE_KEY_PREFIX}{cache_timeframe}"

        def _compute_ids() -> list[int]:
            qs = PlaylistService.trending_queryset(cache_timeframe)[:TRENDING_LIMIT]
            return list(qs.values_list("id", flat=True))

        playlist_ids = cached_or_compute_with_lock(cache_key, _compute_ids, ttl=TRENDING_CACHE_TTL)
        playlists = PlaylistService.row_playlists_by_ids(playlist_ids)
        serializer = PlaylistRowSerializer(playlists, many=True, context={"request": request})
        response = Response(serializer.data)
        response["Cache-Control"] = f"public, max-age={TRENDING_CACHE_TTL}"
        return response

    @extend_schema(responses=VideoSerializer(many=True))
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
