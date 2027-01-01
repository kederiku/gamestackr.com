"""Test du management command backfill_asset_variants."""

import pytest
from catalogs.image_processing import variant_path
from catalogs.models import Asset, AssetVariantStatus, asset_storage
from django.core.management import call_command


@pytest.mark.django_db(transaction=True)
class TestBackfillCommand:
    def test_force_regenerates_existing_variants(self, game_hades, make_image):
        """--force recrée les variantes même si déjà traitées."""
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("h.png", size=(800, 600)),
        )
        # Supprime artificiellement une variante pour vérifier qu'elle est recréée.
        v320 = variant_path(asset.image.name, 320)
        asset_storage.delete(v320)
        assert not asset_storage.exists(v320)

        call_command("backfill_asset_variants", "--force")

        assert asset_storage.exists(v320)

    def test_force_preserves_pending_rename(self, game_hades, make_image, settings):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("h.png", size=(800, 600)),
        )
        old_name = asset.image.name
        settings.ASSETS_PROCESSING_MODE = "async"
        asset.type = Asset.Type.BANNER
        asset.save()
        new_variant = variant_path(asset.image.name, 320)
        assert not asset_storage.exists(new_variant)

        call_command("backfill_asset_variants", "--force")

        asset.refresh_from_db()
        assert asset_storage.exists(new_variant)
        assert asset.variants_available == {"webp": [320, 640], "avif": [320, 640]}
        assert asset.variants_status == AssetVariantStatus.PENDING
        assert asset.variants_pending_old_name == old_name
        assert asset_storage.exists(variant_path(old_name, 320))

    def test_skips_already_processed_without_force(self, game_hades, make_image):
        """Sans --force, les assets avec variants_generated_at != null sont ignorés."""
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("h.png", size=(800, 600)),
        )
        # Simule un asset legacy sans variants_generated_at
        Asset.objects.filter(pk=asset.pk).update(variants_generated_at=None, blurhash="")
        v320 = variant_path(asset.image.name, 320)
        asset_storage.delete(v320)

        call_command("backfill_asset_variants")
        # variante recréée + blurhash repeuplé
        assert asset_storage.exists(v320)
        asset.refresh_from_db()
        assert asset.blurhash
        assert asset.variants_generated_at is not None

    def test_dry_run_writes_nothing(self, game_hades, make_image):
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("h.png", size=(800, 600)),
        )
        Asset.objects.filter(pk=asset.pk).update(variants_generated_at=None)
        v320 = variant_path(asset.image.name, 320)
        asset_storage.delete(v320)

        call_command("backfill_asset_variants", "--dry-run")

        assert not asset_storage.exists(v320)
        asset.refresh_from_db()
        assert asset.variants_generated_at is None
