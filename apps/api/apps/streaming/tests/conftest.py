import pytest
from catalogs.models import Game, Genre
from streaming.models import Creator, Playlist

from testing.factories import CreatorFactory, GameFactory, PlaylistFactory, VideoFactory

# `api_client` : voir le conftest racine apps/api/conftest.py.


@pytest.fixture
def genre_rpg(db) -> Genre:
    return Genre.objects.create(name="Test RPG")


@pytest.fixture
def game_witcher(db, genre_rpg) -> Game:
    game = GameFactory(name="The Witcher 3", description="Open world RPG.")
    game.genres.add(genre_rpg)
    return game


@pytest.fixture
def game_hades(db) -> Game:
    return GameFactory(name="Hades")


@pytest.fixture
def creator_alice(db) -> Creator:
    return CreatorFactory(
        name="Alice Plays",
        channel_url="https://youtube.com/@aliceplays",
        avatar_url="https://yt3.example.com/alice.jpg",
    )


@pytest.fixture
def creator_bob(db) -> Creator:
    return CreatorFactory(
        name="Bob Streams",
        channel_url="https://youtube.com/@bobstreams",
    )


@pytest.fixture
def witcher_playlist(db, creator_alice, game_witcher) -> Playlist:
    playlist = PlaylistFactory(
        name="Witcher Walkthrough",
        creator=creator_alice,
        game=game_witcher,
    )
    VideoFactory(
        playlist=playlist,
        youtube_id="abc12345678",
        duration_seconds=1234,
        title="Partie 1",
        subtitle="Le début",
        order=0,
    )
    VideoFactory(
        playlist=playlist,
        youtube_id="def98765432",
        duration_seconds=987,
        title="Partie 2",
        order=1,
    )
    return playlist
