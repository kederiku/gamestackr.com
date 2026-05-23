"""Tests du pipeline async de génération des variantes.

Couvre :
- Mode `async` : save() ne génère rien inline, marque PENDING.
- Cron `process_pending_assets` régénère et passe à READY.
- Retry avec increment du compteur ; après MAX_ATTEMPTS → FAILED.
- Mode `sync` (default) : comportement legacy inchangé.
"""

from unittest.mock import patch

import pytest
from catalogs import image_processing
from catalogs.image_processing import variant_path
from catalogs.management.commands.process_pending_assets import MAX_ATTEMPTS
from catalogs.models import Asset, AssetVariantStatus, asset_storage
from django.core.management import call_command
from django.test import override_settings


@pytest.mark.django_db(transaction=True)
class TestAsyncSaveBranch:
    def test_async_save_marks_pending_without_generating(self, game_hades, make_image):
        with override_settings(ASSETS_PROCESSING_MODE="async"):
            asset = Asset.objects.create(
                game=game_hades,
                type=Asset.Type.HERO,
                image=make_image("h.png", size=(800, 600)),
            )
            # Nettoie les variantes potentiellement laissées par un test
            # précédent (filesystem partagé, transaction=True ne le rollback pas).
            image_processing.delete_variants_for(asset.image.name, asset_storage)
        asset.refresh_from_db()
        assert asset.variants_status == AssetVariantStatus.PENDING
        assert asset.variants_available == {}
        assert asset.variants_generated_at is None
        assert asset_storage.exists(asset.image.name)
        assert not asset_storage.exists(variant_path(asset.image.name, 320, "webp"))

    def test_sync_save_generates_inline(self, game_hades, make_image):
        # Mode sync (default) : variantes générées dans save().
        asset = Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("h.png", size=(800, 600)),
        )
        assert asset.variants_status == AssetVariantStatus.READY
        assert asset.variants_available
        assert asset.variants_generated_at is not None


@pytest.mark.django_db(transaction=True)
class TestProcessPendingAssetsCommand:
    def test_command_processes_pending_to_ready(self, game_hades, make_image):
        with override_settings(ASSETS_PROCESSING_MODE="async"):
            asset = Asset.objects.create(
                game=game_hades,
                type=Asset.Type.HERO,
                image=make_image("h.png", size=(800, 600)),
            )
        assert asset.variants_status == AssetVariantStatus.PENDING

        call_command("process_pending_assets", "--batch-size=10", "--max-runtime=10")

        asset.refresh_from_db()
        assert asset.variants_status == AssetVariantStatus.READY
        assert asset.variants_available
        assert asset.variants_generated_at is not None
        assert asset_storage.exists(variant_path(asset.image.name, 320, "webp"))

    def test_command_respects_batch_size(self, game_hades, make_image):
        with override_settings(ASSETS_PROCESSING_MODE="async"):
            for i in range(3):
                Asset.objects.create(
                    game=game_hades,
                    type=Asset.Type.SCREENSHOT,
                    order=i,
                    image=make_image(f"s{i}.png", size=(400, 300)),
                )
        call_command("process_pending_assets", "--batch-size=2", "--max-runtime=10")
        ready = Asset.objects.filter(variants_status=AssetVariantStatus.READY).count()
        pending = Asset.objects.filter(variants_status=AssetVariantStatus.PENDING).count()
        assert ready == 2
        assert pending == 1

    def test_command_no_op_when_nothing_pending(self, game_hades, make_image):
        # Asset créé en mode sync → READY direct → rien à faire pour le cron.
        Asset.objects.create(
            game=game_hades,
            type=Asset.Type.HERO,
            image=make_image("h.png", size=(800, 600)),
        )
        call_command("process_pending_assets")
        # Pas d'erreur, pas de changement.

    def test_failure_increments_attempts_and_keeps_pending(self, game_hades, make_image):
        with override_settings(ASSETS_PROCESSING_MODE="async"):
            asset = Asset.objects.create(
                game=game_hades,
                type=Asset.Type.HERO,
                image=make_image("h.png", size=(800, 600)),
            )

        # Mock pour forcer un échec sur la première tentative.
        with patch.object(image_processing, "generate_variants", side_effect=RuntimeError("boom")):
            call_command("process_pending_assets", "--batch-size=1")

        asset.refresh_from_db()
        assert asset.variants_status == AssetVariantStatus.PENDING
        assert asset.variants_attempts == 1

    def test_max_attempts_reached_marks_failed(self, game_hades, make_image):
        with override_settings(ASSETS_PROCESSING_MODE="async"):
            asset = Asset.objects.create(
                game=game_hades,
                type=Asset.Type.HERO,
                image=make_image("h.png", size=(800, 600)),
            )
        # Pré-positionne attempts = MAX-1 pour que le prochain échec bascule FAILED.
        Asset.objects.filter(pk=asset.pk).update(variants_attempts=MAX_ATTEMPTS - 1)

        with patch.object(image_processing, "generate_variants", side_effect=RuntimeError("boom")):
            call_command("process_pending_assets", "--batch-size=1")

        asset.refresh_from_db()
        assert asset.variants_status == AssetVariantStatus.FAILED
        assert asset.variants_attempts == MAX_ATTEMPTS

    def test_failed_assets_are_skipped(self, game_hades, make_image):
        # Un asset FAILED (ou en attempts >= MAX) ne doit plus être picked up.
        with override_settings(ASSETS_PROCESSING_MODE="async"):
            asset = Asset.objects.create(
                game=game_hades,
                type=Asset.Type.HERO,
                image=make_image("h.png", size=(800, 600)),
            )
            image_processing.delete_variants_for(asset.image.name, asset_storage)
        Asset.objects.filter(pk=asset.pk).update(
            variants_status=AssetVariantStatus.FAILED,
            variants_attempts=MAX_ATTEMPTS,
        )

        call_command("process_pending_assets")

        asset.refresh_from_db()
        assert asset.variants_status == AssetVariantStatus.FAILED
        assert asset.variants_available == {}
        assert not asset_storage.exists(variant_path(asset.image.name, 320, "webp"))
