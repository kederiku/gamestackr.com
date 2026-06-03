"""Helpers partagés des serializers catalogs : URL absolue, mixin variants,
et `CountryMiniSerializer` (placé ici car référencé à la fois par `company`
et `taxonomy` — éviter un cycle d'import entre ces deux modules)."""

from drf_spectacular.utils import extend_schema_field, extend_schema_serializer
from rest_framework import serializers

from ..image_processing import ASSET_VARIANT_FORMATS, variant_path
from ..models import Country, asset_storage


def _absolute(request, url: str | None) -> str | None:
    if not url:
        return None
    return request.build_absolute_uri(url) if request else url


@extend_schema_field({"type": "string", "nullable": True})
class AbsoluteFileURLField(serializers.ReadOnlyField):
    """Champ read-only exposant `obj.<source>` (FileField/ImageField) en URL
    absolue, ou None si vide.

    Factorise le patron répété dans ~13 méthodes `get_logo_url` / `get_flag` /
    `get_image` / `get_image_url` : `request = self.context.get("request")` puis
    `_absolute(request, obj.<field>.url) if obj.<field> else None`. Comportement
    strictement identique (None si pas de fichier, URL absolue sinon).

    `@extend_schema_field` force le schéma OpenAPI à `{type: string, nullable}`
    — identique à ce que produisait l'ancien `SerializerMethodField` annoté
    `-> str | None` (le `readOnly: true` vient du `ReadOnlyField`).
    """

    def to_representation(self, value) -> str | None:
        # `value` = le FileField/ImageField (résolu depuis `source`). `.url` lève
        # si le champ est vide → on garde le garde-fou `if value`.
        request = self.context.get("request")
        return _absolute(request, value.url) if value else None


@extend_schema_serializer(component_name="CountryMini")
class CountryMiniSerializer(serializers.ModelSerializer):
    """Forme compacte de Country pour les imbrications (CompanyDetail).

    Inclut le flag_url construit en absolu (cohérent avec CountrySerializer
    parent), mais omet `macro_region` qui n'est pas utile dans le hero studio."""

    flag_url = AbsoluteFileURLField(source="flag")

    class Meta:
        model = Country
        fields = ("code", "name", "slug", "flag_url")


class _ImageAssetVariantsMixin:
    """Logique partagée : `variants` resolver depuis `obj.variants_available`.

    On lit la liste des largeurs disponibles dans le champ `variants_available`
    (JSONField populated par `_regenerate_derivatives`) au lieu de stat le
    storage à chaque render. Sur S3 / object storage, chaque `exists()` = HEAD
    HTTP (~10-50ms) et une page de 20 jeux × 3 assets × 2 formats × 3 widths
    = 360 HEAD calls = 3-18s par page. Lire un JSONField = 0 query DB
    additionnelle (le champ est sur la table déjà SELECTed).

    URLs préfixées via `request.build_absolute_uri` pour cohérence avec le champ
    `image` — un client mobile a besoin de l'origine, et un client web
    cross-origin pareil (api.* vs gamestackr.*).

    Mutualise le comportement entre AssetSerializer et ReleaseAssetSerializer.
    """

    def get_variants(self, obj) -> dict[str, dict[str, str]]:
        if not obj.image or not obj.width:
            return {fmt: {} for fmt in ASSET_VARIANT_FORMATS}

        request = self.context.get("request")

        def absolute(path: str) -> str:
            url = asset_storage.url(path)
            return request.build_absolute_uri(url) if request else url

        available = obj.variants_available or {}
        return {
            fmt: {
                str(w): absolute(variant_path(obj.image.name, w, fmt))
                for w in available.get(fmt, [])
            }
            for fmt in ASSET_VARIANT_FORMATS
        }
