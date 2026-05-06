from catalogs.serializers import GameListSerializer
from rest_framework import serializers

from .models import Creator, Playlist, Video


class CreatorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Creator
        fields = ("id", "name", "slug", "channel_url", "avatar_url")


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
    creator = CreatorSerializer(read_only=True)
    game = GameListSerializer(read_only=True)
    videos = VideoSerializer(many=True, read_only=True)

    class Meta:
        model = Playlist
        fields = (
            "id",
            "name",
            "creator",
            "game",
            "videos",
            "created_at",
            "updated_at",
        )
