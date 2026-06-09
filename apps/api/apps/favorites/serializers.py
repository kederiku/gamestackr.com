from catalogs.serializers import GameListSerializer
from rest_framework import serializers
from streaming.models import Video

from .models import Favorite


class FavoriteTargetSerializer(serializers.Serializer):
    """Payload d'entrée d'un favori — `{type, id}`.

    Utilisé par `toggle` (cible unique) et `bulk` (migration localStorage, en
    `many=True`). La résolution en instance Game/Video (+ filtres de visibilité)
    est faite côté view — d'où un simple `IntegerField`.
    """

    type = serializers.ChoiceField(choices=(Favorite.GAME, Favorite.VIDEO))
    id = serializers.IntegerField(min_value=1)


class FavoriteToggleResponseSerializer(serializers.Serializer):
    """Réponse de l'action `toggle` — nouvel état + id du favori créé (si ajout)."""

    favorited = serializers.BooleanField()
    id = serializers.IntegerField(allow_null=True, required=False)


class FavoriteVideoSerializer(serializers.ModelSerializer):
    """Forme d'un favori VIDÉO — aplatie pour rendre la card sans re-fetch :
    `name` = NOM DE LA VIDÉO (titre YouTube `subtitle`, fallback `title`),
    `thumbnail_url` (miniature), `playlist_id` + `youtube_id` (URL lecteur),
    `game_*` (contexte). Léger : `select_related video__playlist__game` suffit."""

    name = serializers.SerializerMethodField()
    playlist_id = serializers.IntegerField(read_only=True)
    game_name = serializers.CharField(source="playlist.game.name", read_only=True)
    game_slug = serializers.CharField(source="playlist.game.slug", read_only=True)

    class Meta:
        model = Video
        fields = (
            "id",
            "youtube_id",
            "name",
            "thumbnail_url",
            "playlist_id",
            "game_name",
            "game_slug",
        )
        read_only_fields = fields

    def get_name(self, obj: Video) -> str:
        return obj.subtitle or obj.title


class FavoriteSerializer(serializers.ModelSerializer):
    """Forme principale d'un favori — `type` + la cible nichée.

    Selon `type`, soit `game` (GameListSerializer), soit `video`
    (FavoriteVideoSerializer) est renseigné, l'autre est `null`. Le ViewSet
    prefetch les relations pour éviter le N+1.
    """

    type = serializers.CharField(source="kind", read_only=True)
    game = GameListSerializer(read_only=True, allow_null=True)
    video = FavoriteVideoSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Favorite
        fields = ("id", "type", "game", "video", "created_at")
        read_only_fields = fields


class FavoriteExportSerializer(serializers.ModelSerializer):
    """Serializer d'export RGPD (art. 15/20) — donnée brute possédée par l'user.

    Volontairement minimal : type + identifiant lisible de la cible + date."""

    type = serializers.CharField(source="kind", read_only=True)
    game_slug = serializers.CharField(source="game.slug", read_only=True, default=None)
    game_name = serializers.CharField(source="game.name", read_only=True, default=None)
    video_youtube_id = serializers.CharField(
        source="video.youtube_id", read_only=True, default=None
    )
    video_name = serializers.SerializerMethodField()

    class Meta:
        model = Favorite
        fields = (
            "type",
            "game_slug",
            "game_name",
            "video_youtube_id",
            "video_name",
            "created_at",
        )
        read_only_fields = fields

    def get_video_name(self, obj: Favorite) -> str | None:
        if obj.video_id is None:
            return None
        return obj.video.subtitle or obj.video.title
