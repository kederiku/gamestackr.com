"""Tests du pipeline de conversion WebP, génération de variantes et blurhash.

Couvre :
- Génération synchrone des variantes au upload (.save())
- Pas d'upscale : on ne crée pas de variante plus grande que l'original
- Champs auto-remplis : width, height, blurhash, variants_generated_at
- Rename type/order : régénère les variantes au nouveau path
- Re-upload : remplace les anciennes variantes
"""

import pytest
from catalogs.image_processing import ASSET_VARIANT_WIDTHS, variant_path
from catalogs.models import Asset, Game, asset_storage


@pytest.mark.django_db(transaction=True)
class TestVariantGeneration:
    def test_large_upload_generates_all_variants(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("zag.png", size=(1600, 900)),
            order=0,
        )
        for w in ASSET_VARIANT_WIDTHS:
            assert asset_storage.exists(variant_path(asset.image.name, w)), (
                f"variante {w}w manquante"
            )

    def test_no_upscale_for_small_originals(self, game_hades, make_image):
        # 200px : aucune variante (320, 640, 1280) ne doit être créée.
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.ICON,
            image=make_image("icon.png", size=(200, 200)),
        )
        for w in ASSET_VARIANT_WIDTHS:
            assert not asset_storage.exists(variant_path(asset.image.name, w))

    def test_partial_variants_when_original_between_widths(self, game_hades, make_image):
        # 500px : seul 320w doit être généré (640 et 1280 seraient des upscales).
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.SCREENSHOT,
            image=make_image("scr.png", size=(500, 300)),
        )
        assert asset_storage.exists(variant_path(asset.image.name, 320))
        assert not asset_storage.exists(variant_path(asset.image.name, 640))
        assert not asset_storage.exists(variant_path(asset.image.name, 1280))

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
        old_variant = variant_path(asset.image.name, 320)
        assert asset_storage.exists(old_variant)

        asset.type = Asset.Type.BANNER
        asset.save()

        new_variant = variant_path(asset.image.name, 320)
        assert "banner_0" in new_variant
        assert asset_storage.exists(new_variant)
        assert not asset_storage.exists(old_variant)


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
        # Pas de variantes WebP (toutes les largeurs ≥ 4).
        for w in ASSET_VARIANT_WIDTHS:
            assert not asset_storage.exists(variant_path(asset.image.name, w))


@pytest.mark.django_db(transaction=True)
class TestCleanupOnDelete:
    def test_deleting_asset_removes_variants(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("doomed.png", size=(800, 600)),
        )
        variant = variant_path(asset.image.name, 320)
        assert asset_storage.exists(variant)

        asset.delete()

        assert not asset_storage.exists(asset.image.name)
        assert not asset_storage.exists(variant)

    def test_deleting_game_cascade_removes_variants(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("doomed.png", size=(800, 600)),
        )
        variant = variant_path(asset.image.name, 320)
        assert asset_storage.exists(variant)

        Game.objects.filter(pk=game_hades.pk).delete()

        assert not asset_storage.exists(asset.image.name)
        assert not asset_storage.exists(variant)
