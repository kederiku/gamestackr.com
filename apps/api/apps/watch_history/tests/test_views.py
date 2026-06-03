"""Tests d'intégration WatchSessionViewSet — auth scope, upsert, filtres, bulk."""

import pytest
from streaming.models import Video
from watch_history.models import WatchSession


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

    def test_filter_by_playlist(self, api_client, user_alice, video_episode_1):
        # Une 2e playlist disjointe — sa vidéo ne doit pas apparaître dans le
        # listing filtré sur la 1ère playlist.
        other_video = Video.objects.create(
            playlist_id=video_episode_1.playlist_id,
            youtube_id="vid000099",
            duration_seconds=300,
            title="Other",
            order=99,
        )
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=10)
        WatchSession.objects.create(user=user_alice, video=other_video, progress_seconds=10)
        api_client.force_authenticate(user_alice)
        response = api_client.get(f"/v1/me/watch-sessions/?playlist={video_episode_1.playlist_id}")
        assert len(response.json()["results"]) == 2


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
        from streaming.models import Playlist, Video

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
        from streaming.models import Playlist, Video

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
