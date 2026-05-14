from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .filters import PlaylistFilter
from .models import Creator, Playlist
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
