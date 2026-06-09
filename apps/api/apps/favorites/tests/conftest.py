import pytest
from catalogs.models import Game
from django.utils import timezone
from streaming.models import Creator, Playlist, Video

# `api_client`, `user_alice`, `user_bob` : voir le conftest racine apps/api/conftest.py.
# Les favoris ne ciblent que des jeux PUBLIÉS et des vidéos de playlists VISIBLES.


@pytest.fixture
def game(db) -> Game:
    return Game.objects.create(name="The Witcher 3", published_at=timezone.now())


@pytest.fixture
def game_hades(db) -> Game:
    return Game.objects.create(name="Hades", published_at=timezone.now())


@pytest.fixture
def draft_game(db) -> Game:
    # published_at est `default=timezone.now` → on force NULL pour un vrai
    # brouillon, exclu par Game.objects.published().
    return Game.objects.create(name="Unreleased", published_at=None)


@pytest.fixture
def creator(db) -> Creator:
    return Creator.objects.create(name="Vykker", channel_url="https://youtube.com/@vykker")


@pytest.fixture
def playlist(db, creator, game) -> Playlist:
    return Playlist.objects.create(
        name="Witcher Walkthrough", creator=creator, game=game, is_visible=True
    )


@pytest.fixture
def video(db, playlist) -> Video:
    # `subtitle` = vrai titre YouTube (le « nom de la vidéo ») ; `title` générique.
    return Video.objects.create(
        playlist=playlist,
        youtube_id="vid000abc01",
        duration_seconds=600,
        title="Épisode 1",
        subtitle="The Witcher 3 — Intro & premiers pas",
        order=0,
    )


@pytest.fixture
def hidden_video(db, creator, game_hades) -> Video:
    hidden = Playlist.objects.create(
        name="Hidden", creator=creator, game=game_hades, is_visible=False
    )
    return Video.objects.create(
        playlist=hidden, youtube_id="hidden00001", duration_seconds=300, title="Épisode 1", order=0
    )
