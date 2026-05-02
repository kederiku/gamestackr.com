from rest_framework import serializers

from .image_processing import ASSET_VARIANT_FORMATS, ASSET_VARIANT_WIDTHS, variant_path
from .models import Asset, Franchise, Game, Genre, Tag, asset_storage


class GenreSerializer(serializers.ModelSerializer):
    class Meta:
        model = Genre
        fields = ("id", "name", "slug", "description")


class FranchiseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Franchise
        fields = ("id", "name", "slug", "description")


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ("id", "name", "slug", "description")


class AssetSerializer(serializers.ModelSerializer):
    variants = serializers.SerializerMethodField()

    class Meta:
        model = Asset
        fields = (
            "id",
            "type",
            "image",
            "variants",
            "width",
            "height",
            "blurhash",
            "alt_text",
            "order",
        )

    def get_variants(self, obj: Asset) -> dict[str, dict[str, str]]:
        """Variantes structurées par format puis par largeur :
        `{"avif": {"320": url, "640": url, ...}, "webp": {...}}`.

        On déduit la liste depuis `obj.width` plutôt que via `storage.exists()`
        pour éviter N appels filesystem par asset (N+1 sur les listes paginées) :
        la règle est cohérente avec `image_processing.generate_variants`
        (no-upscale = variante créée ssi width_cible < width_originale).
        """
        if not obj.image or not obj.width:
            return {fmt: {} for fmt in ASSET_VARIANT_FORMATS}
        return {
            fmt: {
                str(w): asset_storage.url(variant_path(obj.image.name, w, fmt))
                for w in ASSET_VARIANT_WIDTHS
                if w < obj.width
            }
            for fmt in ASSET_VARIANT_FORMATS
        }


class GameSerializer(serializers.ModelSerializer):
    genres = GenreSerializer(many=True, read_only=True)
    franchises = FranchiseSerializer(many=True, read_only=True)
    tags = TagSerializer(many=True, read_only=True)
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
            "tags",
            "assets",
            "created_at",
            "updated_at",
        )
