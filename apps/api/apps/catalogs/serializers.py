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

        On vérifie `storage.exists()` avant d'exposer chaque URL : sinon, dès
        qu'une variante est manquante (asset créé avant qu'un format soit
        activé, généra­tion partielle, etc.), le `<picture>` côté web pioche le
        premier `<source>` annoncé, fait un 404, et **ne retombe pas** sur le
        format suivant (spec HTML) — l'image reste bloquée sur le blurhash.
        Le coût (~N stats par asset) est négligeable face à des images cassées.

        URLs préfixées via `request.build_absolute_uri` pour cohérence avec le
        champ `image` (que DRF rend déjà absolu) — un client mobile a besoin de
        l'origine, et un client web cross-origin pareil (api.* vs gamestackr.*).
        """
        if not obj.image or not obj.width:
            return {fmt: {} for fmt in ASSET_VARIANT_FORMATS}

        request = self.context.get("request")

        def absolute(path: str) -> str:
            url = asset_storage.url(path)
            return request.build_absolute_uri(url) if request else url

        return {
            fmt: {
                str(w): absolute(path)
                for w in ASSET_VARIANT_WIDTHS
                if w < obj.width
                and asset_storage.exists(path := variant_path(obj.image.name, w, fmt))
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
