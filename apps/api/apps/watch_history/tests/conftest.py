import pytest
from catalogs.models import Game
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from streaming.models import Creator, Playlist, Video

User = get_user_model()


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def user_alice(db) -> "User":
    return User.objects.create_user(username="alice", email="alice@example.com", password="pw")


@pytest.fixture
def user_bob(db) -> "User":
    return User.objects.create_user(username="bob", email="bob@example.com", password="pw")


@pytest.fixture
def game_witcher(db) -> Game:
    return Game.objects.create(name="The Witcher 3", description="Open world RPG.")


@pytest.fixture
def creator_alice(db) -> Creator:
    return Creator.objects.create(
        name="Vykker",
        channel_url="https://youtube.com/@vykker",
    )


@pytest.fixture
def playlist_witcher(db, creator_alice, game_witcher) -> Playlist:
    return Playlist.objects.create(
        name="Witcher 3 walkthrough",
        creator=creator_alice,
        game=game_witcher,
    )


@pytest.fixture
def video_episode_1(db, playlist_witcher) -> Video:
    return Video.objects.create(
        playlist=playlist_witcher,
        youtube_id="vid000001",
        duration_seconds=600,
        title="Episode 1",
        order=0,
    )


@pytest.fixture
def video_episode_2(db, playlist_witcher) -> Video:
    return Video.objects.create(
        playlist=playlist_witcher,
        youtube_id="vid000002",
        duration_seconds=600,
        title="Episode 2",
        order=1,
    )
