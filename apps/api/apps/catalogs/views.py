from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, viewsets
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import AllowAny

from .filters import GameFilter
from .models import Franchise, Game, Genre
from .serializers import FranchiseSerializer, GameSerializer, GenreSerializer


class _ReadOnlySlugViewSet(
    mixins.RetrieveModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = (AllowAny,)
    lookup_field = "slug"


class GameViewSet(_ReadOnlySlugViewSet):
    queryset = Game.objects.prefetch_related("genres", "franchises", "assets").all()
    serializer_class = GameSerializer
    filter_backends = (DjangoFilterBackend, SearchFilter, OrderingFilter)
    filterset_class = GameFilter
    search_fields = ("name", "description")
    ordering_fields = ("name", "created_at", "updated_at")
    ordering = ("name",)


class GenreViewSet(_ReadOnlySlugViewSet):
    queryset = Genre.objects.all()
    serializer_class = GenreSerializer


class FranchiseViewSet(_ReadOnlySlugViewSet):
    queryset = Franchise.objects.all()
    serializer_class = FranchiseSerializer
