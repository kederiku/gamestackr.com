from rest_framework.pagination import CursorPagination, PageNumberPagination


class TaxonomyPagination(PageNumberPagination):
    """Taxonomies (genres/franchises/tags) consommées en un seul aller-retour côté front."""

    page_size = 1000
    max_page_size = 1000


class GameCursorPagination(CursorPagination):
    """Pagination cursor pour /v1/games/ : O(log N) en deep pagination, stable face aux insertions.

    On ajoute systématiquement `-pk` en tiebreaker à l'ordering effectif (qu'il vienne
    du queryset ou de `?ordering=`) — sinon DRF lève AssertionError dès qu'un champ
    non unique est utilisé pour le cursor.
    """

    page_size = 20
    cursor_query_param = "cursor"
    ordering = ("-created_at", "-pk")

    def get_ordering(self, request, queryset, view):
        ordering = super().get_ordering(request, queryset, view)
        if "pk" not in ordering and "-pk" not in ordering:
            ordering = (*ordering, "-pk")
        return ordering
