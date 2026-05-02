"""Tests du pipeline de conversion (WebP + AVIF), variantes et blurhash.

Couvre :
- Génération synchrone des variantes au upload (.save())
- Chaque format produit toutes les largeurs cibles applicables
- Pas d'upscale : on ne crée pas de variante plus grande que l'original
- Champs auto-remplis : width, height, blurhash, variants_generated_at
- Rename type/order : régénère les variantes au nouveau path (tous formats)
- Cleanup : supprime tous les formats au delete
"""

import pytest
from catalogs.image_processing import (
    ASSET_VARIANT_FORMATS,
    ASSET_VARIANT_WIDTHS,
    variant_path,
)
from catalogs.models import Asset, Game, asset_storage


@pytest.mark.django_db(transaction=True)
class TestVariantGeneration:
    def test_large_upload_generates_all_variants_in_all_formats(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("zag.png", size=(1600, 900)),
            order=0,
        )
        for fmt in ASSET_VARIANT_FORMATS:
            for w in ASSET_VARIANT_WIDTHS:
                assert asset_storage.exists(variant_path(asset.image.name, w, fmt)), (
                    f"variante {w}w {fmt} manquante"
                )

    def test_no_upscale_for_small_originals(self, game_hades, make_image):
        # 200px : aucune variante (320, 640, 1280) ne doit être créée, dans aucun format.
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.ICON,
            image=make_image("icon.png", size=(200, 200)),
        )
        for fmt in ASSET_VARIANT_FORMATS:
            for w in ASSET_VARIANT_WIDTHS:
                assert not asset_storage.exists(variant_path(asset.image.name, w, fmt))

    def test_partial_variants_when_original_between_widths(self, game_hades, make_image):
        # 500px : seul 320w doit être généré dans chaque format.
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.SCREENSHOT,
            image=make_image("scr.png", size=(500, 300)),
        )
        for fmt in ASSET_VARIANT_FORMATS:
            assert asset_storage.exists(variant_path(asset.image.name, 320, fmt))
            assert not asset_storage.exists(variant_path(asset.image.name, 640, fmt))
            assert not asset_storage.exists(variant_path(asset.image.name, 1280, fmt))

    def test_avif_smaller_than_webp_at_same_width(self, game_hades, make_image):
        """AVIF doit produire un fichier plus petit que WebP à qualité visuelle équivalente."""
        # 1600px > 1280 cible → la variante 1280w existe pour les deux formats.
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("hero.png", size=(1600, 900), color="blue"),
        )
        webp_size = asset_storage.size(variant_path(asset.image.name, 1280, "webp"))
        avif_size = asset_storage.size(variant_path(asset.image.name, 1280, "avif"))
        assert avif_size < webp_size, (
            f"AVIF ({avif_size}) devrait être < WebP ({webp_size})"
        )

    def test_dimensions_and_blurhash_persisted(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("hero.png", size=(800, 450)),
        )
        asset.refresh_from_db()
        assert asset.width == 800
        assert asset.height == 450
        # blurhash : chaîne ASCII non vide, ~28-32 chars pour 4x3 components.
        assert asset.blurhash
        assert len(asset.blurhash) >= 20
        assert asset.variants_generated_at is not None


@pytest.mark.django_db(transaction=True)
class TestVariantsOnRename:
    def test_changing_type_regenerates_variants_at_new_path(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("h.png", size=(800, 600)),
        )
        old_paths = {fmt: variant_path(asset.image.name, 320, fmt) for fmt in ASSET_VARIANT_FORMATS}
        for path in old_paths.values():
            assert asset_storage.exists(path)

        asset.type = Asset.Type.BANNER
        asset.save()

        for fmt in ASSET_VARIANT_FORMATS:
            new_path = variant_path(asset.image.name, 320, fmt)
            assert "banner_0" in new_path
            assert asset_storage.exists(new_path)
            assert not asset_storage.exists(old_paths[fmt])


@pytest.mark.django_db(transaction=True)
class TestSmallExistingFixtureUnaffected:
    """Le fixture game_witcher_3 utilise une image 4x4 — aucune variante générée,
    mais width/height/blurhash doivent quand même être renseignés."""

    def test_fixture_asset_has_no_variants_but_has_metadata(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        asset.refresh_from_db()
        assert asset.width == 4
        assert asset.height == 4
        assert asset.blurhash  # blurhash fonctionne même sur 4x4
        assert asset.variants_generated_at is not None
        # Pas de variantes (toutes les largeurs ≥ 4) dans aucun format.
        for fmt in ASSET_VARIANT_FORMATS:
            for w in ASSET_VARIANT_WIDTHS:
                assert not asset_storage.exists(variant_path(asset.image.name, w, fmt))


@pytest.mark.django_db(transaction=True)
class TestCleanupOnDelete:
    def test_deleting_asset_removes_all_format_variants(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("doomed.png", size=(800, 600)),
        )
        variants = [
            variant_path(asset.image.name, w, fmt)
            for fmt in ASSET_VARIANT_FORMATS
            for w in (320, 640)
        ]
        for v in variants:
            assert asset_storage.exists(v)

        asset.delete()

        assert not asset_storage.exists(asset.image.name)
        for v in variants:
            assert not asset_storage.exists(v)

    def test_deleting_game_cascade_removes_all_format_variants(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("doomed.png", size=(800, 600)),
        )
        variants = [
            variant_path(asset.image.name, w, fmt)
            for fmt in ASSET_VARIANT_FORMATS
            for w in (320, 640)
        ]
        for v in variants:
            assert asset_storage.exists(v)

        Game.objects.filter(pk=game_hades.pk).delete()

        assert not asset_storage.exists(asset.image.name)
        for v in variants:
            assert not asset_storage.exists(v)
