import io

import pytest
from catalogs.models import Asset, Franchise, Game, Genre, Tag
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient


def _make_image_file(
    name: str = "test.png",
    color: str = "red",
    size: tuple[int, int] = (4, 4),
) -> SimpleUploadedFile:
    buf = io.BytesIO()
    Image.new("RGB", size, color=color).save(buf, format="PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def genre_rpg(db) -> Genre:
    return Genre.objects.create(name="Test RPG")


@pytest.fixture
def genre_action(db) -> Genre:
    return Genre.objects.create(name="Test Action")


@pytest.fixture
def franchise_witcher(db) -> Franchise:
    return Franchise.objects.create(name="The Witcher")


@pytest.fixture
def tag_indie(db) -> Tag:
    return Tag.objects.create(name="Test Indie")


@pytest.fixture
def game_witcher_3(db, genre_rpg, franchise_witcher) -> Game:
    game = Game.objects.create(
        name="The Witcher 3",
        description="Open world action RPG.",
    )
    game.genres.add(genre_rpg)
    game.franchises.add(franchise_witcher)
    Asset.objects.create(
        game=game,
        type=Asset.Type.HERO,
        image=_make_image_file("witcher-hero.png"),
        alt_text="Geralt looking heroic",
        order=0,
    )
    return game


@pytest.fixture
def game_hades(db, genre_action) -> Game:
    game = Game.objects.create(
        name="Hades",
        description="Roguelike dungeon crawler.",
    )
    game.genres.add(genre_action)
    return game


@pytest.fixture
def make_image():
    return _make_image_file
