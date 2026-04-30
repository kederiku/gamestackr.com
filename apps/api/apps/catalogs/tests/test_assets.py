"""Tests dédiés aux comportements spécifiques du modèle Asset :
upload_to (path bucket-shardé), rename sur changement type/order, cleanup
des fichiers physiques via django-cleanup.

Note : django-cleanup défère la suppression jusqu'au commit de la transaction.
Sous @pytest.mark.django_db classique (rollback en fin de test), le commit
n'arrive pas et les fichiers ne sont pas supprimés. On utilise donc
`transaction=True` sur les tests qui vérifient le filesystem.
"""

import pytest
from catalogs.models import ASSET_BUCKET_WIDTH, Asset, Game, asset_storage, asset_upload_to


@pytest.mark.django_db
class TestUploadPath:
    def test_path_uses_bucket_shard_and_game_id(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        assert asset.image.name == f"games/00000-00999/{game_witcher_3.id}/hero_0.png"

    def test_bucket_label_for_high_id(self):
        # Mock instance — on teste juste la fonction de path
        class _Stub:
            game_id = 12_345
            type = "HERO"
            order = 0

        path = asset_upload_to(_Stub(), "original.JPG")
        # bucket = (12345 // 1000) * 1000 = 12000 → "12000-12999"
        assert path == "games/12000-12999/12345/hero_0.jpg"

    def test_extension_lowercased_and_extracted(self):
        class _Stub:
            game_id = 1
            type = "SCREENSHOT"
            order = 3

        assert asset_upload_to(_Stub(), "MyPhoto.PNG") == "games/00000-00999/1/screenshot_3.png"

    def test_bucket_width_is_1000(self):
        assert ASSET_BUCKET_WIDTH == 1000


@pytest.mark.django_db(transaction=True)
class TestRenameOnTypeOrOrderChange:
    def test_changing_type_renames_physical_file(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        old_path = asset.image.name
        assert asset_storage.exists(old_path)

        asset.type = Asset.Type.BANNER
        asset.save()
        new_path = asset.image.name

        assert "banner_0" in new_path
        assert asset_storage.exists(new_path)
        # django-cleanup supprime l'ancien fichier au commit
        assert not asset_storage.exists(old_path)

    def test_changing_order_renames_physical_file(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        old_path = asset.image.name

        asset.order = 5
        asset.save()
        new_path = asset.image.name

        assert "hero_5" in new_path
        assert asset_storage.exists(new_path)
        assert not asset_storage.exists(old_path)

    def test_no_rename_when_type_and_order_unchanged(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        original_path = asset.image.name
        asset.alt_text = "Updated alt"
        asset.save()
        assert asset.image.name == original_path


@pytest.mark.django_db(transaction=True)
class TestCleanupOnDelete:
    def test_deleting_asset_removes_physical_file(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        path = asset.image.name
        assert asset_storage.exists(path)

        asset.delete()

        assert not asset_storage.exists(path)

    def test_deleting_game_cascades_and_removes_files(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        path = asset.image.name
        assert asset_storage.exists(path)

        game_witcher_3.delete()

        assert Asset.objects.count() == 0
        assert not asset_storage.exists(path)

    def test_deleting_game_via_queryset_also_removes_files(self, game_witcher_3):
        path = game_witcher_3.assets.first().image.name
        assert asset_storage.exists(path)

        Game.objects.filter(pk=game_witcher_3.pk).delete()

        # django-cleanup gère les bulk deletes via signal post_delete émis
        # par Django pour chaque ligne en CASCADE.
        assert not asset_storage.exists(path)
