from catalogs.serializers import GameListSerializer
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .models import Creator, Playlist, Video

# Nombre max de vidéos sérialisées dans la *list* playlists. Le détail
# (`retrieve`) renvoie l'array complet. Les list endpoints n'affichent pas les
# vidéos (cards uniquement) — `videos_count` / `videos_total_seconds` donnent
# les totaux exacts. Borne le payload des playlists très longues sans changer
# le contrat OpenAPI (le champ reste `Video[]`).
PLAYLIST_LIST_VIDEOS_CAP = 50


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
    videos = serializers.SerializerMethodField()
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

    @extend_schema_field(VideoSerializer(many=True))
    def get_videos(self, obj: Playlist) -> list[dict]:
        # `obj.videos.all()` utilise le prefetch (déjà trié + en mémoire). Sur la
        # list on borne à PLAYLIST_LIST_VIDEOS_CAP pour ne pas exploser le payload
        # (N playlists × M vidéos) ; le détail renvoie l'array complet. Le slice
        # opère sur la liste prefetchée → aucune query supplémentaire.
        videos = obj.videos.all()
        view = self.context.get("view")
        if view is not None and getattr(view, "action", None) == "list":
            videos = videos[:PLAYLIST_LIST_VIDEOS_CAP]
        return VideoSerializer(videos, many=True, context=self.context).data

    def get_videos_count(self, obj: Playlist) -> int:
        # Compte TOTAL (non borné) via le prefetch (déjà en mémoire) → pas de query.
        return len(obj.videos.all())

    def get_videos_total_seconds(self, obj: Playlist) -> int:
        return sum(v.duration_seconds for v in obj.videos.all())
