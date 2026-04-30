from rest_framework import serializers

from .models import Asset, Franchise, Game, Genre


class GenreSerializer(serializers.ModelSerializer):
    class Meta:
        model = Genre
        fields = ("id", "name", "slug", "description")


class FranchiseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Franchise
        fields = ("id", "name", "slug", "description")


class AssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Asset
        fields = ("id", "type", "image", "alt_text", "order")


class GameSerializer(serializers.ModelSerializer):
    genres = GenreSerializer(many=True, read_only=True)
    franchises = FranchiseSerializer(many=True, read_only=True)
    assets = AssetSerializer(many=True, read_only=True)

    class Meta:
        model = Game
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "genres",
            "franchises",
            "assets",
            "created_at",
            "updated_at",
        )
