"""Fixtures locales aux tests users.

`api_client`, `user_alice`, `user_bob` (mot de passe « pw ») viennent du
conftest racine `apps/api/conftest.py`. Ici on ajoute juste de quoi fabriquer
une `WatchSession` (pour tester l'effacement en cascade + l'export).
"""

import pytest
from catalogs.models import Game
from streaming.models import Creator, Playlist, Video
from watch_history.models import WatchSession


@pytest.fixture
def video(db) -> Video:
    game = Game.objects.create(name="The Witcher 3", description="Open world RPG.")
    creator = Creator.objects.create(name="Vykker", channel_url="https://youtube.com/@vykker")
    playlist = Playlist.objects.create(name="Witcher 3 walkthrough", creator=creator, game=game)
    return Video.objects.create(
        playlist=playlist,
        youtube_id="vid000001",
        duration_seconds=600,
        title="Episode 1",
        order=0,
    )


@pytest.fixture
def watch_session(db, user_alice, video) -> WatchSession:
    return WatchSession.objects.create(user=user_alice, video=video, progress_seconds=120)
