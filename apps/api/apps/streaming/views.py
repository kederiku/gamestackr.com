from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, viewsets
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny

from .filters import PlaylistFilter
from .models import Creator, Playlist
from .serializers import CreatorSerializer, PlaylistSerializer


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
    queryset = Playlist.objects.select_related("creator", "game").prefetch_related(
        "videos",
        "game__genres",
        "game__franchises",
        "game__assets",
    )
    serializer_class = PlaylistSerializer
    permission_classes = (AllowAny,)
    filter_backends = (DjangoFilterBackend, OrderingFilter)
    filterset_class = PlaylistFilter
    ordering_fields = ("name", "created_at")
    ordering = ("-created_at",)
