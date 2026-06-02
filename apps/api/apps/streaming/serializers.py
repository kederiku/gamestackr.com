from catalogs.serializers import GameListSerializer
from rest_framework import serializers

from .models import Creator, Playlist, Video


class PlaylistRowSerializer(serializers.ModelSerializer):
    """Forme slim d'une playlist pour les rangs creator de la home.

    Évite de sérialiser tout l'array `videos` (PlaylistSerializer standard)
    quand on a besoin uniquement de la 1ère vidéo pour router le clic d'une
    card vers le lecteur. La view qui consomme ce serializer doit prefetch
    les vidéos triées via `Prefetch("videos", queryset=..., to_attr="ordered_videos")`.
    """

    game = GameListSerializer(read_only=True)
    first_video_youtube_id = serializers.SerializerMethodField()

    class Meta:
        model = Playlist
        fields = ("id", "name", "game", "first_video_youtube_id")

    def get_first_video_youtube_id(self, obj: Playlist) -> str | None:
        ordered = getattr(obj, "ordered_videos", None)
        if ordered:
            return ordered[0].youtube_id
        first = obj.videos.order_by("order", "id").first()
        return first.youtube_id if first else None


class CreatorSerializer(serializers.ModelSerializer):
    """Forme principale d'un creator.

    Quand le viewset annote les stats (action `retrieve`), les 4 champs
    `playlists_count`, `videos_count`, `total_duration_seconds` et
    `unique_games_count` sont exposés. Sur les autres actions (nested dans
    PlaylistSerializer, list), ils sont `null` — le frontend doit fallback
    proprement (ex: cacher la meta line).
    """

    playlists_count = serializers.IntegerField(read_only=True, allow_null=True)
    videos_count = serializers.IntegerField(read_only=True, allow_null=True)
    total_duration_seconds = serializers.IntegerField(read_only=True, allow_null=True)
    unique_games_count = serializers.IntegerField(read_only=True, allow_null=True)

    class Meta:
        model = Creator
        fields = (
            "id",
            "name",
            "slug",
            "channel_url",
            "avatar_url",
            "playlists_count",
            "videos_count",
            "total_duration_seconds",
            "unique_games_count",
        )


class VideoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Video
        fields = (
            "id",
            "youtube_id",
            "duration_seconds",
            "title",
            "subtitle",
            "thumbnail_url",
            "order",
        )


class PlaylistSerializer(serializers.ModelSerializer):
    """Forme principale d'une playlist.

    `videos_count` et `videos_total_seconds` exposent les agrégats à partir
    des vidéos déjà prefetchées (zéro query supplémentaire). Le frontend doit
    privilégier ces champs aux calculs depuis l'array `videos` — pour qu'à
    terme on puisse paginer/tronquer `videos` sans casser les totaux affichés.
    """

    creator = CreatorSerializer(read_only=True)
    game = GameListSerializer(read_only=True)
    videos = VideoSerializer(many=True, read_only=True)
    videos_count = serializers.SerializerMethodField()
    videos_total_seconds = serializers.SerializerMethodField()

    class Meta:
        model = Playlist
        fields = (
            "id",
            "name",
            "creator",
            "game",
            "videos",
            "videos_count",
            "videos_total_seconds",
            "created_at",
            "updated_at",
        )

    def get_videos_count(self, obj: Playlist) -> int:
        # `obj.videos.all()` utilise le prefetch (déjà en mémoire) → pas de query.
        return len(obj.videos.all())

    def get_videos_total_seconds(self, obj: Playlist) -> int:
        return sum(v.duration_seconds for v in obj.videos.all())
