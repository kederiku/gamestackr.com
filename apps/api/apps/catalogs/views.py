from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, viewsets
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny

from .filters import GameFilter
from .models import Franchise, Game, Genre, Tag
from .serializers import FranchiseSerializer, GameSerializer, GenreSerializer, TagSerializer


class _ReadOnlySlugViewSet(
    mixins.RetrieveModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = (AllowAny,)
    lookup_field = "slug"


class GameViewSet(_ReadOnlySlugViewSet):
    queryset = Game.objects.prefetch_related("genres", "franchises", "tags", "assets").all()
    serializer_class = GameSerializer
    filter_backends = (DjangoFilterBackend, SearchFilter, OrderingFilter)
    filterset_class = GameFilter
    search_fields = ("name", "description")
    ordering_fields = ("name", "created_at", "updated_at")
    ordering = ("name",)

    def filter_queryset(self, queryset):
        # `.distinct()` indispensable dès qu'on combine plusieurs filtres M2M
        # (ex: ?genre=A&genre=B, ou ?tag=X&genre=A) : sans ça, les JOINs
        # produisent des doublons et faussent le count du paginator.
        return super().filter_queryset(queryset).distinct()


class GenreViewSet(_ReadOnlySlugViewSet):
    queryset = Genre.objects.all()
    serializer_class = GenreSerializer


class FranchiseViewSet(_ReadOnlySlugViewSet):
    queryset = Franchise.objects.all()
    serializer_class = FranchiseSerializer


class TagViewSet(_ReadOnlySlugViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
