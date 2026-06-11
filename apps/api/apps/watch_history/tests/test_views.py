"""Tests d'intégration WatchSessionViewSet — auth scope, upsert, filtres, bulk."""

import pytest
from streaming.models import Video
from watch_history.models import WatchSession

from testing.factories import PlaylistFactory, VideoFactory


@pytest.mark.django_db
class TestWatchSessionListAuth:
    def test_list_requires_authentication(self, api_client):
        response = api_client.get("/v1/me/watch-sessions/")
        assert response.status_code == 401

    def test_list_scoped_to_current_user(self, api_client, user_alice, user_bob, video_episode_1):
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=42)
        WatchSession.objects.create(user=user_bob, video=video_episode_1, progress_seconds=999)
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/")
        assert response.status_code == 200
        # Réponse paginée par défaut de DRF — on inspecte `results`.
        results = response.json()["results"]
        assert len(results) == 1
        assert results[0]["progress_seconds"] == 42


@pytest.mark.django_db
class TestWatchSessionUpsert:
    def test_create_new_session_returns_201(self, api_client, user_alice, video_episode_1):
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": video_episode_1.id, "progress_seconds": 120},
            format="json",
        )
        assert response.status_code == 201
        assert response.json()["progress_seconds"] == 120
        assert response.json()["completed"] is False
        assert WatchSession.objects.filter(user=user_alice, video=video_episode_1).exists()

    def test_repost_updates_existing_session_returns_200(
        self, api_client, user_alice, video_episode_1
    ):
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=50)
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": video_episode_1.id, "progress_seconds": 300},
            format="json",
        )
        assert response.status_code == 200
        assert response.json()["progress_seconds"] == 300
        # Une seule row malgré le re-post — update_or_create par (user, video).
        assert WatchSession.objects.filter(user=user_alice, video=video_episode_1).count() == 1

    def test_completed_flag_set_when_progress_crosses_threshold(
        self, api_client, user_alice, video_episode_1
    ):
        api_client.force_authenticate(user_alice)
        # 95% de 600s = 570s — exactement le seuil.
        response = api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": video_episode_1.id, "progress_seconds": 570},
            format="json",
        )
        assert response.json()["completed"] is True

    def test_progress_preserved_when_client_sends_zero(
        self, api_client, user_alice, video_episode_1
    ):
        """Cas typique du remount du lecteur : on re-POST avec progress=0 sans
        connaître la position antérieure. Le backend doit conserver les 120s
        déjà sauvegardées, sinon la reprise via `seekTo` est cassée."""
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=120)
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": video_episode_1.id, "progress_seconds": 0},
            format="json",
        )
        assert response.status_code == 200
        # La progress n'a PAS été écrasée par 0.
        assert response.json()["progress_seconds"] == 120

    def test_completed_does_not_regress_when_user_scrubs_back(
        self, api_client, user_alice, video_episode_1
    ):
        WatchSession.objects.create(
            user=user_alice, video=video_episode_1, progress_seconds=600, completed=True
        )
        api_client.force_authenticate(user_alice)
        # L'user revient à 60s (revisionnage partiel) — la vidéo reste « vue ».
        response = api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": video_episode_1.id, "progress_seconds": 60},
            format="json",
        )
        assert response.json()["completed"] is True

    def test_out_of_range_progress_returns_400_not_500(
        self, api_client, user_alice, video_episode_1
    ):
        # Régression BUG-H2 : une valeur au-delà de la borne (INT UNSIGNED de la
        # colonne) doit être rejetée en 400 par le serializer, pas exploser en
        # DataError 500 à l'INSERT.
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": video_episode_1.id, "progress_seconds": 9_999_999_999_999},
            format="json",
        )
        assert response.status_code == 400
        assert not WatchSession.objects.filter(user=user_alice, video=video_episode_1).exists()

    def test_bulk_out_of_range_progress_returns_400_not_500(
        self, api_client, user_alice, video_episode_1
    ):
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/bulk/",
            [{"video_id": video_episode_1.id, "progress_seconds": 9_999_999_999_999}],
            format="json",
        )
        assert response.status_code == 400


@pytest.mark.django_db
class TestWatchSessionFilters:
    def test_filter_by_completed(self, api_client, user_alice, video_episode_1, video_episode_2):
        WatchSession.objects.create(
            user=user_alice, video=video_episode_1, progress_seconds=600, completed=True
        )
        WatchSession.objects.create(user=user_alice, video=video_episode_2, progress_seconds=50)
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/?completed=false")
        results = response.json()["results"]
        assert [r["youtube_id"] for r in results] == ["vid000002"]

    def test_filter_by_playlist(
        self, api_client, user_alice, video_episode_1, creator_alice, game_witcher
    ):
        """Le filtre ?playlist= n'affiche que les sessions de la playlist demandée.

        Correction du test original (BUG) : l'ancienne version créait other_video
        avec playlist_id=video_episode_1.playlist_id — soit la MÊME playlist. Le
        filtre n'était donc jamais vraiment exercé (les 2 sessions étaient dans la
        même playlist et l'assertion len==2 passait même si le filtre était ignoré).
        On crée ici une vraie 2e playlist pour que l'exclusion soit réelle.
        """

        # 2e playlist réelle — disjointe de playlist_witcher.
        other_playlist = PlaylistFactory(
            name="Autre série",
            creator=creator_alice,
            game=game_witcher,
        )
        other_video = VideoFactory(
            playlist=other_playlist,
            youtube_id="vid000099",
            duration_seconds=300,
            title="Épisode autre",
            order=0,
        )
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=10)
        WatchSession.objects.create(user=user_alice, video=other_video, progress_seconds=10)
        api_client.force_authenticate(user_alice)

        # Filtre sur la 1ère playlist → 1 seule session (pas celle de other_playlist).
        response = api_client.get(f"/v1/me/watch-sessions/?playlist={video_episode_1.playlist_id}")
        results = response.json()["results"]
        assert len(results) == 1
        assert results[0]["youtube_id"] == video_episode_1.youtube_id

    def test_filter_by_nonexistent_playlist_returns_empty(self, api_client, user_alice):
        """Un ?playlist= qui ne correspond à aucune playlist connue renvoie une liste vide."""
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/?playlist=99999")
        assert response.status_code == 200
        assert response.json()["results"] == []

    def test_filter_by_non_numeric_playlist_returns_empty(
        self, api_client, user_alice, video_episode_1
    ):
        """Un ?playlist= non numérique ne doit pas provoquer un crash (ValueError → 500)."""
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=10)
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/?playlist=abc")
        assert response.status_code == 200
        assert response.json()["results"] == []


@pytest.mark.django_db
class TestWatchSessionDestroy:
    def test_destroy_only_own_session(self, api_client, user_alice, user_bob, video_episode_1):
        bobs = WatchSession.objects.create(
            user=user_bob, video=video_episode_1, progress_seconds=10
        )
        api_client.force_authenticate(user_alice)
        # Alice ne peut pas supprimer la session de Bob — get_queryset la filtre,
        # donc 404 (pas 403, on ne révèle pas l'existence).
        response = api_client.delete(f"/v1/me/watch-sessions/{bobs.id}/")
        assert response.status_code == 404
        assert WatchSession.objects.filter(id=bobs.id).exists()

    def test_destroy_own_session(self, api_client, user_alice, video_episode_1):
        s = WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=10)
        api_client.force_authenticate(user_alice)
        response = api_client.delete(f"/v1/me/watch-sessions/{s.id}/")
        assert response.status_code == 204
        assert not WatchSession.objects.filter(id=s.id).exists()


@pytest.mark.django_db
class TestWatchSessionClear:
    """Action `clear` — purge totale de l'historique pour l'user courant."""

    def test_requires_authentication(self, api_client):
        response = api_client.delete("/v1/me/watch-sessions/clear/")
        assert response.status_code == 401

    def test_clears_only_current_user(
        self,
        api_client,
        user_alice,
        user_bob,
        video_episode_1,
        video_episode_2,
    ):
        # Alice : 2 sessions. Bob : 1 session. clear() d'Alice ne doit
        # PAS toucher celles de Bob.
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=10)
        WatchSession.objects.create(user=user_alice, video=video_episode_2, progress_seconds=20)
        WatchSession.objects.create(user=user_bob, video=video_episode_1, progress_seconds=99)
        api_client.force_authenticate(user_alice)
        response = api_client.delete("/v1/me/watch-sessions/clear/")
        assert response.status_code == 204
        assert WatchSession.objects.filter(user=user_alice).count() == 0
        assert WatchSession.objects.filter(user=user_bob).count() == 1

    def test_idempotent_when_empty(self, api_client, user_alice):
        api_client.force_authenticate(user_alice)
        response = api_client.delete("/v1/me/watch-sessions/clear/")
        assert response.status_code == 204


@pytest.mark.django_db
class TestWatchSessionReset:
    """Action `reset` — purge explicite (progress=0, completed=False)."""

    def test_requires_authentication(self, api_client, user_alice, video_episode_1):
        session = WatchSession.objects.create(
            user=user_alice, video=video_episode_1, progress_seconds=300
        )
        response = api_client.post(f"/v1/me/watch-sessions/{session.id}/reset/")
        assert response.status_code == 401

    def test_only_own_session(self, api_client, user_alice, user_bob, video_episode_1):
        bobs = WatchSession.objects.create(
            user=user_bob, video=video_episode_1, progress_seconds=300, completed=True
        )
        api_client.force_authenticate(user_alice)
        # Pas dans le get_queryset filtré sur Alice → 404.
        response = api_client.post(f"/v1/me/watch-sessions/{bobs.id}/reset/")
        assert response.status_code == 404
        bobs.refresh_from_db()
        assert bobs.progress_seconds == 300
        assert bobs.completed is True

    def test_reset_sets_progress_to_zero_and_clears_completed(
        self, api_client, user_alice, video_episode_1
    ):
        session = WatchSession.objects.create(
            user=user_alice, video=video_episode_1, progress_seconds=580, completed=True
        )
        api_client.force_authenticate(user_alice)
        response = api_client.post(f"/v1/me/watch-sessions/{session.id}/reset/")
        assert response.status_code == 200
        payload = response.json()
        assert payload["progress_seconds"] == 0
        assert payload["completed"] is False
        session.refresh_from_db()
        assert session.progress_seconds == 0
        assert session.completed is False


@pytest.mark.django_db
class TestWatchSessionContinue:
    """Endpoint dédoublonné par playlist — pour la home « Continue à regarder »."""

    def test_requires_authentication(self, api_client):
        response = api_client.get("/v1/me/watch-sessions/continue/")
        assert response.status_code == 401

    def test_returns_one_session_per_playlist_with_highest_episode(
        self, api_client, user_alice, video_episode_1, video_episode_2
    ):
        # Même playlist, deux épisodes en cours — on doit retourner le plus
        # avancé (epNum 2 = video_episode_2 avec order=1).
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=10)
        WatchSession.objects.create(user=user_alice, video=video_episode_2, progress_seconds=20)
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/continue/")
        assert response.status_code == 200
        payload = response.json()
        # Une seule entrée pour cette playlist — celle de l'épisode 2.
        assert len(payload) == 1
        assert payload[0]["youtube_id"] == "vid000002"
        assert payload[0]["ep_num"] == 2

    def test_excludes_completed_sessions(
        self, api_client, user_alice, video_episode_1, video_episode_2
    ):
        # Episode 1 complété, episode 2 en cours — on doit ne voir que l'ep 2.
        WatchSession.objects.create(
            user=user_alice, video=video_episode_1, progress_seconds=600, completed=True
        )
        WatchSession.objects.create(user=user_alice, video=video_episode_2, progress_seconds=30)
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/continue/")
        payload = response.json()
        assert len(payload) == 1
        assert payload[0]["youtube_id"] == "vid000002"

    def test_preserves_updated_at_desc_order_across_playlists(
        self, api_client, user_alice, playlist_witcher, video_episode_1, creator_alice, game_witcher
    ):
        # 2 playlists : la 2e a été touchée plus récemment → doit apparaître
        # en premier malgré le epNum plus bas.
        from streaming.models import Playlist

        playlist_2 = Playlist.objects.create(name="P2", creator=creator_alice, game=game_witcher)
        video_other = Video.objects.create(
            playlist=playlist_2,
            youtube_id="vid000099",
            duration_seconds=600,
            title="Other",
            order=0,
        )
        # P1 = video_episode_1 (touchée la première)
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=10)
        # P2 (touchée après)
        WatchSession.objects.create(user=user_alice, video=video_other, progress_seconds=20)
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/continue/")
        payload = response.json()
        assert len(payload) == 2
        # La plus récente d'abord.
        assert payload[0]["youtube_id"] == "vid000099"
        assert payload[1]["youtube_id"] == "vid000001"

    def test_caps_to_10_playlists(self, api_client, user_alice, creator_alice, game_witcher):
        from streaming.models import Playlist

        # 12 playlists, une session par playlist — on attend 10 résultats.
        for i in range(12):
            playlist = Playlist.objects.create(
                name=f"P{i}", creator=creator_alice, game=game_witcher
            )
            video = Video.objects.create(
                playlist=playlist,
                youtube_id=f"vid{i:08d}",
                duration_seconds=600,
                title=f"V{i}",
                order=0,
            )
            WatchSession.objects.create(user=user_alice, video=video, progress_seconds=10)
        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/continue/")
        payload = response.json()
        assert len(payload) == 10


@pytest.mark.django_db
class TestWatchSessionBulk:
    def test_bulk_upsert(self, api_client, user_alice, video_episode_1, video_episode_2):
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/bulk/",
            [
                {"video_id": video_episode_1.id, "progress_seconds": 120},
                {"video_id": video_episode_2.id, "progress_seconds": 580},
            ],
            format="json",
        )
        assert response.status_code == 200
        payload = response.json()
        assert len(payload) == 2
        # 580/600 > 95% → completed True sur le 2e item.
        by_yt = {p["youtube_id"]: p for p in payload}
        assert by_yt["vid000001"]["completed"] is False
        assert by_yt["vid000002"]["completed"] is True

    def test_bulk_dedups_against_existing(self, api_client, user_alice, video_episode_1):
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=50)
        api_client.force_authenticate(user_alice)
        api_client.post(
            "/v1/me/watch-sessions/bulk/",
            [{"video_id": video_episode_1.id, "progress_seconds": 300}],
            format="json",
        )
        assert WatchSession.objects.filter(user=user_alice, video=video_episode_1).count() == 1
        assert (
            WatchSession.objects.get(user=user_alice, video=video_episode_1).progress_seconds == 300
        )

    def test_bulk_preserves_progress_when_item_sends_zero(
        self, api_client, user_alice, video_episode_1
    ):
        # Cohérence avec `create` : un item bulk à 0 (remount) ne doit pas écraser
        # une progression déjà enregistrée.
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=200)
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/bulk/",
            [{"video_id": video_episode_1.id, "progress_seconds": 0}],
            format="json",
        )
        assert response.status_code == 200
        session = WatchSession.objects.get(user=user_alice, video=video_episode_1)
        assert session.progress_seconds == 200


@pytest.mark.django_db
class TestWatchSessionVisibility:
    """Restriction aux vidéos de playlists visibles (is_visible=True).

    Le serializer utilise Video.objects.visible() comme queryset du champ
    video_id : une vidéo appartenant à une playlist masquée est invisible au
    système de validation et donne une 400 côté écriture.
    Équivalent du test test_toggle_video_of_hidden_playlist_404 côté favoris.
    """

    def test_create_session_on_hidden_playlist_video_returns_400(
        self, api_client, user_alice, hidden_video
    ):
        """POST /v1/me/watch-sessions/ avec une vidéo de playlist masquée → 400.

        Le champ video_id restreint son queryset à Video.objects.visible() :
        l'id de la vidéo masquée est inconnu du serializer → erreur de
        validation, aucune WatchSession créée.
        """
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": hidden_video.id, "progress_seconds": 30},
            format="json",
        )
        assert response.status_code == 400
        assert "video_id" in response.json()
        assert not WatchSession.objects.filter(user=user_alice, video=hidden_video).exists()

    def test_bulk_with_hidden_playlist_video_returns_400(
        self, api_client, user_alice, hidden_video
    ):
        """POST /v1/me/watch-sessions/bulk/ tout-ou-rien — la validation échoue
        si un item pointe une vidéo de playlist masquée.

        Le bulk utilise WatchSessionBulkItemSerializer qui s'appuie sur le
        même _video_id_field() → la 400 est levée avant toute écriture.
        """
        api_client.force_authenticate(user_alice)
        response = api_client.post(
            "/v1/me/watch-sessions/bulk/",
            [{"video_id": hidden_video.id, "progress_seconds": 30}],
            format="json",
        )
        assert response.status_code == 400
        assert not WatchSession.objects.filter(user=user_alice, video=hidden_video).exists()

    def test_list_still_returns_session_after_playlist_becomes_hidden(
        self, api_client, user_alice, video_episode_1, playlist_witcher
    ):
        """Comportement figé : une session existante reste accessible en lecture
        même si sa playlist est masquée après la création.

        _base_queryset() ne filtre pas par is_visible — la session de visionnage
        appartient à l'user et lui est toujours lisible. Ce choix est documenté :
        masquer une playlist ne doit pas faire disparaître silencieusement
        l'historique d'un utilisateur qui a regardé des vidéos avant le masquage.
        """
        session = WatchSession.objects.create(
            user=user_alice, video=video_episode_1, progress_seconds=120
        )
        api_client.force_authenticate(user_alice)

        # La playlist est maintenant masquée.
        playlist_witcher.is_visible = False
        playlist_witcher.save()

        response = api_client.get("/v1/me/watch-sessions/")
        assert response.status_code == 200
        results = response.json()["results"]
        # La session est toujours présente dans la liste de l'user.
        assert any(r["id"] == session.id for r in results)


@pytest.mark.django_db
class TestWatchSessionPagination:
    """WatchSessionPagination expose page_size au client.

    Régression documentée : avec PageNumberPagination global (page_size_query_param=None),
    le ?page_size envoyé par useWatchSessionsByPlaylist était ignoré et les vidéos
    au-delà de la 20e ne recevaient jamais le badge « vu ». Ces tests verrouillent
    la correction (WatchSessionPagination avec page_size=200, max_page_size=500).
    """

    def test_page_size_param_is_honored(
        self, api_client, user_alice, creator_alice, game_witcher, playlist_witcher
    ):
        """?page_size=N retourne exactement N résultats si plus de N sessions existent."""
        n = 5
        for i in range(n + 1):
            video = VideoFactory(
                playlist=playlist_witcher,
                youtube_id=f"pag{i:08d}",
                duration_seconds=100,
                title=f"Ep {i}",
                order=i + 10,
            )
            WatchSession.objects.create(user=user_alice, video=video, progress_seconds=10)

        api_client.force_authenticate(user_alice)
        response = api_client.get(f"/v1/me/watch-sessions/?page_size={n}")
        assert response.status_code == 200
        body = response.json()
        assert len(body["results"]) == n
        # Il reste au moins 1 session → le curseur suivant est non nul.
        assert body["next"] is not None

    def test_page_size_above_max_is_clamped(self, api_client, user_alice, playlist_witcher):
        """?page_size au-delà de max_page_size (500) est plafonné silencieusement."""
        # On crée 3 sessions — suffisant pour confirmer que la réponse ne plante pas.
        for i in range(3):
            video = VideoFactory(
                playlist=playlist_witcher,
                youtube_id=f"clm{i:08d}",
                duration_seconds=100,
                title=f"Ep {i}",
                order=i + 20,
            )
            WatchSession.objects.create(user=user_alice, video=video, progress_seconds=5)

        api_client.force_authenticate(user_alice)
        # 99999 >> max_page_size=500 — DRF doit clamp sans erreur.
        response = api_client.get("/v1/me/watch-sessions/?page_size=99999")
        assert response.status_code == 200
        # Toutes les 3 sessions sont retournées (< max réel 500).
        assert len(response.json()["results"]) == 3

    def test_default_page_size_is_200(self, api_client, user_alice, playlist_witcher):
        """Sans ?page_size, la valeur par défaut (200) s'applique.

        On vérifie que 150 sessions < 200 → tout tient dans une seule page
        (next == null) et que count == 150.
        """
        count = 150
        for i in range(count):
            video = VideoFactory(
                playlist=playlist_witcher,
                youtube_id=f"def{i:08d}",
                duration_seconds=100,
                title=f"Ep {i}",
                order=i + 30,
            )
            WatchSession.objects.create(user=user_alice, video=video, progress_seconds=5)

        api_client.force_authenticate(user_alice)
        response = api_client.get("/v1/me/watch-sessions/")
        assert response.status_code == 200
        body = response.json()
        assert body["count"] == count
        assert len(body["results"]) == count
        assert body["next"] is None
