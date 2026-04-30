import django_filters

from .models import Playlist


class PlaylistFilter(django_filters.FilterSet):
    """Filtre par ID numérique (creator/game), conformément à la demande métier."""

    creator = django_filters.NumberFilter(field_name="creator_id")
    game = django_filters.NumberFilter(field_name="game_id")

    class Meta:
        model = Playlist
        fields = ("creator", "game")
