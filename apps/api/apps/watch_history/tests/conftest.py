import pytest
from catalogs.models import Game
from streaming.models import Creator, Playlist, Video

from testing.factories import CreatorFactory, GameFactory, PlaylistFactory, VideoFactory

# `api_client`, `user_alice`, `user_bob` : voir le conftest racine apps/api/conftest.py.


@pytest.fixture
def game_witcher(db) -> Game:
    return GameFactory(name="The Witcher 3", description="Open world RPG.")


@pytest.fixture
def creator_alice(db) -> Creator:
    return CreatorFactory(
        name="Vykker",
        channel_url="https://youtube.com/@vykker",
    )


@pytest.fixture
def playlist_witcher(db, creator_alice, game_witcher) -> Playlist:
    return PlaylistFactory(
        name="Witcher 3 walkthrough",
        creator=creator_alice,
        game=game_witcher,
    )


@pytest.fixture
def video_episode_1(db, playlist_witcher) -> Video:
    return VideoFactory(
        playlist=playlist_witcher,
        youtube_id="vid000001",
        duration_seconds=600,
        title="Episode 1",
        order=0,
    )


@pytest.fixture
def video_episode_2(db, playlist_witcher) -> Video:
    return VideoFactory(
        playlist=playlist_witcher,
        youtube_id="vid000002",
        duration_seconds=600,
        title="Episode 2",
        order=1,
    )
