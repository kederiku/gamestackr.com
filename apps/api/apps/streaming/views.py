from django.db.models import Count, IntegerField, OuterRef, Q, QuerySet, Subquery, Sum
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .filters import PlaylistFilter
from .models import Creator, Playlist, Video
from .serializers import CreatorSerializer, PlaylistSerializer, VideoSerializer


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
        if self.action != "retrieve":
            return Creator.objects.all()

        playlists_filter = Q(creator_id=OuterRef("pk"), is_visible=True)
        videos_filter = Q(
            playlist__creator_id=OuterRef("pk"), playlist__is_visible=True
        )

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
            "game__genres",
            "game__franchises",
            "game__assets",
        )
    )
    serializer_class = PlaylistSerializer
    permission_classes = (AllowAny,)
    filter_backends = (DjangoFilterBackend, OrderingFilter)
    filterset_class = PlaylistFilter
    ordering_fields = ("name", "created_at")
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
