"""Tests du dashboard admin (core/admin/dashboard.py).

Couvre :
- `_compute_stats` : présence de toutes les clés ds_* et cohérence des comptes
- `ds_releases_chart` / `ds_videos_chart` : JSON valide avec labels/datasets alignés
- `_recent_activity` : agrégation multi-modèles, tri desc, cap, fallback label, user système
- `_get_stats` : mise en cache (2e appel ne requery pas si cache chaud)

Les tests supposent un cache isolé par le conftest racine (`_isolated_cache` autouse).
"""

import json

import pytest
from catalogs.models import Asset, AssetVariantStatus, GameRelease, Platform, ReleaseAsset
from django.core.cache import cache
from django.utils import timezone
from streaming.models import Video

from core.admin.dashboard import _CACHE_KEY, _compute_stats, _get_stats, _recent_activity
from testing.factories import (
    GameFactory,
    PlaylistFactory,
    VideoFactory,
)

pytestmark = pytest.mark.django_db


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _make_platform(name="PC Test"):
    return Platform.objects.create(name=name)


def _create_asset_with_status(game, asset_type, status, order=0):
    """Crée un Asset avec un variants_status donné sans déclencher le pipeline image.

    On utilise `bulk_create` (bypass de `save()`) pour éviter que le pipeline
    de génération de variantes tente d'ouvrir un fichier inexistant en mode sync.
    """
    objs = Asset.objects.bulk_create(
        [
            Asset(
                game=game,
                type=asset_type,
                image="assets/fake.png",
                variants_status=status,
                order=order,
            )
        ]
    )
    return objs[0]


def _create_release_asset_with_status(release, asset_type, status):
    """Idem pour ReleaseAsset."""
    objs = ReleaseAsset.objects.bulk_create(
        [
            ReleaseAsset(
                release=release,
                type=asset_type,
                image="releases/fake.png",
                variants_status=status,
            )
        ]
    )
    return objs[0]


# ---------------------------------------------------------------------------
# _compute_stats : clés et comptes
# ---------------------------------------------------------------------------


class TestComputeStats:
    def test_retourne_toutes_les_cles_ds(self):
        """Toutes les clés ds_* attendues sont présentes dans le résultat."""
        stats = _compute_stats()
        cles_attendues = {
            "ds_games_total",
            "ds_games_by_category",
            "ds_games_by_status",
            "ds_releases_total",
            "ds_releases_recent_7d",
            "ds_assets_pending",
            "ds_assets_failed",
            "ds_assets_total",
            "ds_playlists_total",
            "ds_videos_total",
            "ds_videos_recent_30d",
            "ds_releases_chart",
            "ds_videos_chart",
            "ds_recent_activity",
            "ds_links",
        }
        assert cles_attendues.issubset(set(stats.keys()))

    def test_games_total_compte_tous_les_jeux(self):
        GameFactory.create_batch(3)
        stats = _compute_stats()
        # ds_games_total = somme des valeurs de ds_games_by_category
        assert stats["ds_games_total"] == sum(stats["ds_games_by_category"].values())
        assert stats["ds_games_total"] >= 3

    def test_releases_total_et_recent_7j(self):
        """Distingue une release ancienne d'une récente (dans les 7 derniers jours)."""
        platform = _make_platform("TestPlatform7d")
        game = GameFactory()

        # Release ancienne : décalée manuellement via update (bypass timestamps auto)
        release_ancienne = GameRelease.objects.create(game=game, platform=platform)
        GameRelease.objects.filter(pk=release_ancienne.pk).update(
            created_at=timezone.now() - timezone.timedelta(days=10)
        )

        # Release récente : timestamp par défaut (now)
        GameRelease.objects.create(game=game, platform=platform, edition="Deluxe")

        stats = _compute_stats()
        assert stats["ds_releases_total"] >= 2
        assert stats["ds_releases_recent_7d"] >= 1

    def test_assets_pending_somme_asset_et_releaseasset(self):
        """pending_total = Asset(PENDING) + ReleaseAsset(PENDING)."""
        game = GameFactory()
        platform = _make_platform("PendingPlatform")
        release = GameRelease.objects.create(game=game, platform=platform)

        _create_asset_with_status(game, Asset.Type.HERO, AssetVariantStatus.PENDING)
        _create_release_asset_with_status(
            release, ReleaseAsset.Type.COVER_FRONT, AssetVariantStatus.PENDING
        )

        stats = _compute_stats()
        assert stats["ds_assets_pending"] >= 2

    def test_assets_failed_somme_asset_et_releaseasset(self):
        """failed_total = Asset(FAILED) + ReleaseAsset(FAILED)."""
        game = GameFactory()
        platform = _make_platform("FailedPlatform")
        release = GameRelease.objects.create(game=game, platform=platform)

        _create_asset_with_status(game, Asset.Type.LIBRARY, AssetVariantStatus.FAILED)
        _create_release_asset_with_status(
            release, ReleaseAsset.Type.COVER_BACK, AssetVariantStatus.FAILED
        )

        stats = _compute_stats()
        assert stats["ds_assets_failed"] >= 2

    def test_playlists_et_videos_totaux(self):
        """Compte global de playlists et vidéos (visibles ou non)."""
        playlist = PlaylistFactory()
        VideoFactory.create_batch(3, playlist=playlist)

        stats = _compute_stats()
        assert stats["ds_playlists_total"] >= 1
        assert stats["ds_videos_total"] >= 3

    def test_videos_recent_30j(self):
        """Vidéos récentes (< 30 jours) vs anciennes."""
        playlist = PlaylistFactory()

        video_ancienne = VideoFactory(playlist=playlist)
        Video.objects.filter(pk=video_ancienne.pk).update(
            created_at=timezone.now() - timezone.timedelta(days=40)
        )

        VideoFactory(playlist=playlist)  # récente par défaut

        stats = _compute_stats()
        assert stats["ds_videos_recent_30d"] >= 1


# ---------------------------------------------------------------------------
# Charts : JSON valide avec labels/datasets alignés
# ---------------------------------------------------------------------------


class TestCharts:
    def test_releases_chart_est_json_valide(self):
        stats = _compute_stats()
        try:
            data = json.loads(stats["ds_releases_chart"])
        except json.JSONDecodeError:
            pytest.fail("ds_releases_chart n'est pas du JSON valide")
        assert "labels" in data
        assert "datasets" in data

    def test_releases_chart_labels_et_datasets_alignes(self):
        """Chaque dataset a autant de points que de labels."""
        stats = _compute_stats()
        data = json.loads(stats["ds_releases_chart"])
        for ds in data["datasets"]:
            assert len(ds["data"]) == len(data["labels"])

    def test_videos_chart_est_json_valide(self):
        stats = _compute_stats()
        try:
            data = json.loads(stats["ds_videos_chart"])
        except json.JSONDecodeError:
            pytest.fail("ds_videos_chart n'est pas du JSON valide")
        assert "labels" in data
        assert "datasets" in data

    def test_videos_chart_labels_et_datasets_alignes(self):
        stats = _compute_stats()
        data = json.loads(stats["ds_videos_chart"])
        for ds in data["datasets"]:
            assert len(ds["data"]) == len(data["labels"])


# ---------------------------------------------------------------------------
# _recent_activity
# ---------------------------------------------------------------------------


class TestRecentActivity:
    def test_tri_par_date_desc(self):
        """Les entrées sont triées de la plus récente à la plus ancienne."""
        game = GameFactory()
        # Provoquer une 2e entrée history (modification)
        game.name = "Modified Name"
        game.save()

        items = _recent_activity(limit=50)
        assert len(items) >= 2
        for i in range(len(items) - 1):
            assert items[i]["date"] >= items[i + 1]["date"]

    def test_cap_au_limit(self):
        """Le résultat ne dépasse pas le `limit` demandé."""
        GameFactory.create_batch(5)
        items = _recent_activity(limit=3)
        assert len(items) <= 3

    def test_label_fallback_quand_fk_orpheline(self):
        """Quand la lambda de label lève (FK orpheline), le fallback est utilisé
        et aucune exception n'est propagée.

        Cas : une GameRelease dont on supprime le jeu parent → GameRelease.__str__
        tentera d'accéder à release.game qui n'existe plus.
        """
        game = GameFactory()
        platform = _make_platform("OrphanPlatform")
        GameRelease.objects.create(game=game, platform=platform)

        # Supprimer le game provoque une FK orpheline dans l'historique
        game.delete()

        # _recent_activity ne doit pas lever
        items = _recent_activity(limit=50)
        assert isinstance(items, list)

    def test_history_user_systeme_quand_null(self):
        """Quand history_user est NULL (save sans request), le champ user vaut 'système'."""
        game = GameFactory()
        # simple_history sans request → history_user est NULL
        entry = game.history.first()
        assert entry.history_user is None

        items = _recent_activity(limit=10)
        game_items = [it for it in items if "Game" in it["label"]]
        assert any(it["user"] == "système" for it in game_items)

    def test_chaque_item_a_les_cles_requises(self):
        """Chaque item retourné contient les clés attendues par le template."""
        GameFactory()
        items = _recent_activity(limit=5)
        assert len(items) >= 1
        cles = {"label", "date", "user", "type", "reason", "url"}
        for item in items:
            assert cles.issubset(set(item.keys()))


# ---------------------------------------------------------------------------
# _get_stats : mise en cache
# ---------------------------------------------------------------------------


class TestGetStatsCache:
    def test_premier_appel_calcule_les_stats(self):
        """Sans cache, _get_stats appelle _compute_stats et retourne les données."""
        stats = _get_stats()
        assert "ds_games_total" in stats

    def test_deuxieme_appel_lit_le_cache(self, django_assert_num_queries):
        """Le 2e appel ne ré-exécute pas de queries DB si le cache est chaud."""
        # Warm-up : 1er appel remplit le cache
        _get_stats()
        # Vérifier que le cache a bien été peuplé
        cached = cache.get(_CACHE_KEY)
        assert cached is not None

        # 2e appel doit lire depuis le cache, sans aucune query DB
        with django_assert_num_queries(0):
            result = _get_stats()
        assert result is not None
        assert "ds_games_total" in result

    def test_cache_expire_et_recompute(self):
        """Après expiration simulée, _get_stats recompute les stats."""
        _get_stats()
        # Simuler l'expiration en supprimant manuellement la clé cache
        cache.delete(_CACHE_KEY)
        result = _get_stats()
        assert result is not None
        assert "ds_games_total" in result
