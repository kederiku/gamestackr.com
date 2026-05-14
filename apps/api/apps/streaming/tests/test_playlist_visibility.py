"""Tests pour le champ `Playlist.is_visible` :

- Modèle : default value, db_index
- API publique : list exclut, détail 404, action /videos/ 404
- Cascade catalog : `Game.playlists_count` ne compte que les visibles, le filtre
  DLC orphelin traite les playlists désactivées comme inexistantes
- Admin : visible dans le changelist (toutes), filtre, badge, actions bulk
"""

import pytest
from catalogs.models import Game
from django.contrib import admin as django_admin
from django.contrib.auth import get_user_model
from django.test import RequestFactory
from streaming.models import Playlist, Video

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def hidden_playlist(db, witcher_playlist) -> Playlist:
    """Playlist du Witcher mais désactivée (toggle is_visible=False)."""
    witcher_playlist.is_visible = False
    witcher_playlist.save()
    return witcher_playlist


@pytest.fixture
def admin_request(db):
    rf = RequestFactory()
    User = get_user_model()
    user = User.objects.create_superuser("admintest", "a@example.com", "x")
    req = rf.get("/admin/")
    req.user = user
    return req


# ---------------------------------------------------------------------------
# Modèle
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestPlaylistVisibilityModel:
    def test_default_is_true(self, creator_alice, game_witcher):
        # Régression critique : à la création, une playlist est visible par
        # défaut (sinon import en bulk masquerait tout silencieusement).
        playlist = Playlist.objects.create(name="Test", creator=creator_alice, game=game_witcher)
        assert playlist.is_visible is True

    def test_existing_playlists_remain_visible_after_migration(self, witcher_playlist):
        # La migration 0003 ajoute le champ avec default=True → toutes les
        # playlists existantes restent visibles. Régression majeure si default
        # devient False par erreur (catalog public devient vide).
        assert witcher_playlist.is_visible is True


# ---------------------------------------------------------------------------
# API publique : Playlist
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestPlaylistAPIVisibility:
    def test_list_excludes_hidden(self, api_client, hidden_playlist):
        response = api_client.get("/v1/playlists/")
        assert response.status_code == 200
        assert response.json()["count"] == 0

    def test_list_includes_visible(self, api_client, witcher_playlist):
        response = api_client.get("/v1/playlists/")
        assert response.status_code == 200
        assert response.json()["count"] == 1

    def test_detail_404_when_hidden(self, api_client, hidden_playlist):
        # Bookmark sur une playlist désactivée → 404 (cf. décision UX :
        # cacher complètement plutôt que renvoyer un payload masqué).
        response = api_client.get(f"/v1/playlists/{hidden_playlist.id}/")
        assert response.status_code == 404

    def test_detail_200_when_visible(self, api_client, witcher_playlist):
        response = api_client.get(f"/v1/playlists/{witcher_playlist.id}/")
        assert response.status_code == 200

    def test_filter_by_creator_excludes_hidden_playlists(
        self, api_client, hidden_playlist, creator_bob, game_hades
    ):
        # Si on filtre par creator, on ne doit pas voir les playlists
        # désactivées du creator (sinon fuite d'info "ce creator a fait X
        # playlists" même si certaines sont cachées).
        creator_bob.playlists.create(name="Bob visible", game=game_hades)
        response = api_client.get(f"/v1/playlists/?creator={hidden_playlist.creator.id}")
        assert response.status_code == 200
        assert response.json()["count"] == 0


# ---------------------------------------------------------------------------
# API publique : cascade vers Video (action /videos/)
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestVideoCascadeVisibility:
    def test_videos_action_404_when_playlist_hidden(self, api_client, hidden_playlist):
        # /v1/playlists/<id>/videos/ → 404 si la playlist est désactivée,
        # sinon le client pourrait deviner l'id et exposer les vidéos.
        response = api_client.get(f"/v1/playlists/{hidden_playlist.id}/videos/")
        assert response.status_code == 404

    def test_videos_action_200_when_playlist_visible(self, api_client, witcher_playlist):
        response = api_client.get(f"/v1/playlists/{witcher_playlist.id}/videos/")
        assert response.status_code == 200
        assert len(response.json()["results"]) == 2

    def test_videos_still_in_db_when_playlist_hidden(self, hidden_playlist):
        # On ne supprime PAS les vidéos quand on désactive la playlist
        # (réversibilité du toggle). Just qu'elles sont invisibles côté API.
        assert Video.objects.filter(playlist=hidden_playlist).count() == 2


# ---------------------------------------------------------------------------
# Catalogs : impact sur GameDetailSerializer.playlists_count + filtre DLC
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestCatalogsCascadeVisibility:
    def test_game_detail_playlists_count_excludes_hidden(self, api_client, hidden_playlist):
        # Si toutes les playlists d'un Game sont désactivées,
        # `playlists_count` doit être 0 (sinon le badge UI serait incohérent
        # avec le tab Playlists qui n'affichera rien).
        response = api_client.get(f"/v1/games/{hidden_playlist.game.slug}/")
        assert response.status_code == 200
        assert response.json()["playlists_count"] == 0

    def test_game_detail_playlists_count_with_mix(self, api_client, witcher_playlist, creator_bob):
        # 1 visible + 1 cachée → count = 1
        creator_bob.playlists.create(name="Hidden", game=witcher_playlist.game, is_visible=False)
        response = api_client.get(f"/v1/games/{witcher_playlist.game.slug}/")
        assert response.json()["playlists_count"] == 1

    def test_dlc_orphan_filter_treats_hidden_as_no_playlist(
        self, api_client, creator_alice, game_witcher
    ):
        # GameViewSet.get_queryset list cache les DLC sans playlist visible.
        # Une playlist `is_visible=False` ne doit PAS faire « apparaître »
        # un DLC dans la liste publique.
        dlc = Game.objects.create(
            name="Witcher 3 DLC", category=Game.Category.DLC, parent_game=game_witcher
        )
        creator_alice.playlists.create(name="Hidden DLC walk", game=dlc, is_visible=False)
        response = api_client.get("/v1/games/")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert dlc.slug not in slugs

    def test_dlc_orphan_filter_includes_dlc_with_visible_playlist(
        self, api_client, creator_alice, game_witcher
    ):
        # Régression : un DLC avec une playlist VISIBLE doit toujours
        # apparaître dans la liste publique.
        dlc = Game.objects.create(
            name="Witcher 3 DLC", category=Game.Category.DLC, parent_game=game_witcher
        )
        creator_alice.playlists.create(name="Visible DLC walk", game=dlc)
        response = api_client.get("/v1/games/")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert dlc.slug in slugs


# ---------------------------------------------------------------------------
# Admin
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestPlaylistAdminVisibility:
    def test_admin_changelist_shows_all_including_hidden(
        self, admin_request, witcher_playlist, hidden_playlist
    ):
        # L'admin doit voir toutes les playlists (sinon impossible de les
        # réactiver). On vérifie que get_queryset n'applique PAS le filtre
        # is_visible=True qui est appliqué côté API publique.
        from streaming.admin import PlaylistAdmin

        admin_instance = PlaylistAdmin(Playlist, django_admin.site)
        qs = admin_instance.get_queryset(admin_request)
        # hidden_playlist == witcher_playlist (même instance, juste toggled)
        # donc on attend 1 entrée (visible OU pas).
        assert qs.count() == 1

    def test_hide_selected_action_marks_invisible(self, admin_request, witcher_playlist):
        from streaming.admin import PlaylistAdmin

        admin_instance = PlaylistAdmin(Playlist, django_admin.site)
        # Wrap dans un real session/messages-aware request stub via
        # django.contrib.messages middleware. Plus simple : on patch
        # message_user pour ne pas avoir besoin du middleware setup.
        admin_instance.message_user = lambda *a, **kw: None  # type: ignore[method-assign]
        qs = Playlist.objects.filter(pk=witcher_playlist.pk)
        admin_instance.hide_selected(admin_request, qs)
        witcher_playlist.refresh_from_db()
        assert witcher_playlist.is_visible is False

    def test_show_selected_action_marks_visible(self, admin_request, hidden_playlist):
        from streaming.admin import PlaylistAdmin

        admin_instance = PlaylistAdmin(Playlist, django_admin.site)
        admin_instance.message_user = lambda *a, **kw: None  # type: ignore[method-assign]
        qs = Playlist.objects.filter(pk=hidden_playlist.pk)
        admin_instance.show_selected(admin_request, qs)
        hidden_playlist.refresh_from_db()
        assert hidden_playlist.is_visible is True

    def test_admin_list_filter_includes_visibility(self):
        from streaming.admin import PlaylistAdmin

        # is_visible doit être en list_filter pour permettre de filtrer
        # rapidement « toutes les désactivées » dans l'admin.
        assert "is_visible" in PlaylistAdmin.list_filter
