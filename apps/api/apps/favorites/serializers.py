from catalogs.serializers import GameListSerializer
from rest_framework import serializers
from streaming.serializers import PlaylistRowSerializer

from .models import Favorite


class FavoriteTargetSerializer(serializers.Serializer):
    """Payload d'entrée d'un favori — `{type, id}`.

    Utilisé par `toggle` (cible unique) et `bulk` (migration localStorage, en
    `many=True`). La résolution en instance Game/Playlist (+ filtres de
    visibilité) est faite côté view, pas ici — d'où un simple `IntegerField`.
    """

    type = serializers.ChoiceField(choices=(Favorite.GAME, Favorite.PLAYLIST))
    id = serializers.IntegerField(min_value=1)


class FavoriteToggleResponseSerializer(serializers.Serializer):
    """Réponse de l'action `toggle` — nouvel état + id du favori créé (si ajout)."""

    favorited = serializers.BooleanField()
    id = serializers.IntegerField(allow_null=True, required=False)


class FavoriteSerializer(serializers.ModelSerializer):
    """Forme principale d'un favori — `type` + la cible nichée.

    Selon `type`, soit `game` (GameListSerializer), soit `playlist`
    (PlaylistRowSerializer) est renseigné, l'autre est `null`. Les deux shapes
    sont celles déjà utilisées pour les cards côté front → rendu direct sans
    re-fetch (aligné avec `useFavorites`). Le ViewSet prefetch les relations
    pour éviter le N+1.
    """

    type = serializers.CharField(source="kind", read_only=True)
    # `allow_null` : exactement une cible est renseignée (cf. CheckConstraint) →
    # l'autre est null. Sans ça, le schéma OpenAPI les marquerait non-nullables
    # et les types générés mentiraient (Game au lieu de Game | null).
    game = GameListSerializer(read_only=True, allow_null=True)
    playlist = PlaylistRowSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Favorite
        fields = ("id", "type", "game", "playlist", "created_at")
        read_only_fields = fields


class FavoriteExportSerializer(serializers.ModelSerializer):
    """Serializer d'export RGPD (art. 15/20) — donnée brute possédée par l'user.

    Volontairement minimal (pas de rendu enrichi) : type + identifiant lisible
    de la cible + date d'ajout, pour un export portable sans coût de requête
    (`select_related` game/playlist suffit côté view)."""

    type = serializers.CharField(source="kind", read_only=True)
    game_slug = serializers.CharField(source="game.slug", read_only=True, default=None)
    game_name = serializers.CharField(source="game.name", read_only=True, default=None)
    playlist_id = serializers.IntegerField(source="playlist.id", read_only=True, default=None)
    playlist_name = serializers.CharField(source="playlist.name", read_only=True, default=None)

    class Meta:
        model = Favorite
        fields = (
            "type",
            "game_slug",
            "game_name",
            "playlist_id",
            "playlist_name",
            "created_at",
        )
        read_only_fields = fields
