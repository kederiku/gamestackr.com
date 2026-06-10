"""Fixtures locales aux tests users.

`api_client`, `user_alice`, `user_bob` (mot de passe « pw ») viennent du
conftest racine `apps/api/conftest.py`. Ici on ajoute juste de quoi fabriquer
une `WatchSession` (pour tester l'effacement en cascade + l'export).
"""

import pytest
from streaming.models import Video
from watch_history.models import WatchSession

from testing.factories import VideoFactory


@pytest.fixture
def video(db) -> Video:
    # Tout l'empilement Game → Creator → Playlist vient des SubFactory.
    return VideoFactory(
        playlist__name="Witcher 3 walkthrough",
        playlist__creator__name="Vykker",
        playlist__creator__channel_url="https://youtube.com/@vykker",
        playlist__game__name="The Witcher 3",
        playlist__game__description="Open world RPG.",
        youtube_id="vid000001",
        duration_seconds=600,
        title="Episode 1",
        order=0,
    )


@pytest.fixture
def watch_session(db, user_alice, video) -> WatchSession:
    return WatchSession.objects.create(user=user_alice, video=video, progress_seconds=120)
