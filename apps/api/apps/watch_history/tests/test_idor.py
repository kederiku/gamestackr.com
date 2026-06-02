"""Tests IDOR explicites : un utilisateur ne doit jamais voir ni toucher les
sessions de visionnage d'un autre.

Les routes destroy / reset / clear / list sont déjà couvertes côté `test_views`.
Ce fichier centralise et complète les surfaces non couvertes explicitement :
`continue`, `bulk`, et le filtre `list?playlist=` (qui pourrait fuiter les
sessions d'un autre user partageant la même playlist).
"""

import pytest
from watch_history.models import WatchSession


@pytest.mark.django_db
class TestWatchSessionIDOR:
    def test_continue_excludes_other_users_sessions(
        self, api_client, user_alice, user_bob, video_episode_1
    ):
        # Bob a une session non terminée ; Alice n'en a aucune.
        WatchSession.objects.create(user=user_bob, video=video_episode_1, progress_seconds=10)
        api_client.force_authenticate(user_alice)

        response = api_client.get("/v1/me/watch-sessions/continue/")

        assert response.status_code == 200
        assert response.json() == []

    def test_list_filtered_by_playlist_does_not_leak_other_users(
        self, api_client, user_alice, user_bob, video_episode_1
    ):
        WatchSession.objects.create(user=user_alice, video=video_episode_1, progress_seconds=42)
        WatchSession.objects.create(user=user_bob, video=video_episode_1, progress_seconds=999)
        playlist_id = video_episode_1.playlist_id
        api_client.force_authenticate(user_alice)

        response = api_client.get(f"/v1/me/watch-sessions/?playlist={playlist_id}")

        assert response.status_code == 200
        results = response.json()["results"]
        assert len(results) == 1
        assert results[0]["progress_seconds"] == 42

    def test_bulk_writes_only_to_current_user(
        self, api_client, user_alice, user_bob, video_episode_1
    ):
        # Le payload bulk ne porte pas d'`user` : il doit toujours écrire pour
        # le compte authentifié, jamais pour un autre.
        api_client.force_authenticate(user_alice)

        response = api_client.post(
            "/v1/me/watch-sessions/bulk/",
            [{"video_id": video_episode_1.id, "progress_seconds": 30}],
            format="json",
        )

        assert response.status_code == 200
        assert WatchSession.objects.filter(user=user_alice, video=video_episode_1).exists()
        assert not WatchSession.objects.filter(user=user_bob).exists()

    def test_bulk_cannot_overwrite_another_users_existing_session(
        self, api_client, user_alice, user_bob, video_episode_1
    ):
        # Bob a déjà une session sur cette vidéo. Le bulk d'Alice crée la SIENNE
        # sans toucher celle de Bob (clé d'unicité = (user, video)).
        bob_session = WatchSession.objects.create(
            user=user_bob, video=video_episode_1, progress_seconds=500
        )
        api_client.force_authenticate(user_alice)

        api_client.post(
            "/v1/me/watch-sessions/bulk/",
            [{"video_id": video_episode_1.id, "progress_seconds": 10}],
            format="json",
        )

        bob_session.refresh_from_db()
        assert bob_session.progress_seconds == 500
        assert WatchSession.objects.filter(video=video_episode_1).count() == 2

    def test_create_upsert_does_not_touch_other_users_session(
        self, api_client, user_alice, user_bob, video_episode_1
    ):
        bob_session = WatchSession.objects.create(
            user=user_bob, video=video_episode_1, progress_seconds=777
        )
        api_client.force_authenticate(user_alice)

        api_client.post(
            "/v1/me/watch-sessions/",
            {"video_id": video_episode_1.id, "progress_seconds": 5},
            format="json",
        )

        bob_session.refresh_from_db()
        assert bob_session.progress_seconds == 777
