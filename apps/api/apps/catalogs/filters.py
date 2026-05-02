import django_filters

from .models import Franchise, Game, Genre, Tag


class GameFilter(django_filters.FilterSet):
    genre = django_filters.ModelMultipleChoiceFilter(
        field_name="genres__slug",
        to_field_name="slug",
        queryset=Genre.objects.all(),
        conjoined=False,  # OR : matche si au moins un des genres correspond
    )
    franchise = django_filters.ModelMultipleChoiceFilter(
        field_name="franchises__slug",
        to_field_name="slug",
        queryset=Franchise.objects.all(),
        conjoined=False,
    )
    tag = django_filters.ModelMultipleChoiceFilter(
        field_name="tags__slug",
        to_field_name="slug",
        queryset=Tag.objects.all(),
        conjoined=False,
    )

    class Meta:
        model = Game
        fields = ("genre", "franchise", "tag")
