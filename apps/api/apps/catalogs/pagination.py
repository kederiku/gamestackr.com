from django.db.models import IntegerField
from django.db.models.functions import Coalesce
from rest_framework.pagination import CursorPagination, PageNumberPagination


class TaxonomyPagination(PageNumberPagination):
    """Taxonomies (genres/franchises/tags) consommées en un seul aller-retour côté front."""

    page_size = 1000
    max_page_size = 1000


class GameCursorPagination(CursorPagination):
    """Curseur sur la première clé du tri, avec `-pk` pour départager les ex æquo."""

    page_size = 20
    cursor_query_param = "cursor"
    ordering = ("-created_at", "-pk")

    def paginate_queryset(self, queryset, request, view=None):
        primary = super().get_ordering(request, queryset, view)[0]
        if primary.lstrip("-") == "first_release_year":
            # DRF compare le premier champ au curseur avec < ou >, ce qui exclut
            # les NULL. Une borne hors du SMALLINT UNSIGNED les place en dernier
            # dans les deux sens sans changer les années exposées par l'API.
            cursor = super().decode_cursor(request)
            legacy = cursor is not None and cursor.position == "None"
            fallback = -1 if primary.startswith("-") or legacy else 65536
            queryset = queryset.annotate(
                _cursor_year=Coalesce("first_release_year", fallback, output_field=IntegerField())
            )
        return super().paginate_queryset(queryset, request, view)

    def decode_cursor(self, request):
        cursor = super().decode_cursor(request)
        if cursor and cursor.position == "None" and self.ordering[0].lstrip("-") == "_cursor_year":
            # Les anciens liens MariaDB sérialisaient NULL, inférieur à toute année, en « None ».
            return cursor._replace(position="-1")
        return cursor

    def get_ordering(self, request, queryset, view):
        ordering = super().get_ordering(request, queryset, view)
        if ordering[0].lstrip("-") == "first_release_year":
            ordering = (ordering[0].replace("first_release_year", "_cursor_year"), *ordering[1:])
        if "pk" not in ordering and "-pk" not in ordering:
            ordering = (*ordering, "-pk")
        return ordering
