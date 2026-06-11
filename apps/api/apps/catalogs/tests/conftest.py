import io

import pytest
from catalogs.models import (
    AgeRating,
    Asset,
    Company,
    ContentDescriptor,
    Country,
    Franchise,
    Game,
    Genre,
    Platform,
    RatingOrganization,
    Tag,
)
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

# `api_client` : voir le conftest racine apps/api/conftest.py.


@pytest.fixture(autouse=True)
def _isolated_media_root(settings, tmp_path):
    """Redirige MEDIA_ROOT vers un répertoire temporaire pour toute la suite
    catalogs.

    Sans cet override, les tests qui créent de vrais fichiers (Asset.image,
    AgeRating.image, etc.) écrivent dans apps/api/media/ — le MEDIA_ROOT réel
    de l'application. Avec @pytest.mark.django_db(transaction=True), la DB est
    flushée mais les fichiers restent sur disque entre les tests (pas de
    post_delete sur TRUNCATE), ce qui provoque une pollution croisée.

    `asset_storage = OverwriteStorage()` est instancié au niveau module mais
    sa propriété `location` est un `cached_property` invalidé par le signal
    `setting_changed` que Django envoie quand `settings.MEDIA_ROOT` change
    via la fixture `settings` de pytest-django — pas besoin de patcher manuellement
    `asset_storage.location`.

    Inspiré de core/tests/test_media_serving.py (fixture locale `media_root`).
    """
    settings.MEDIA_ROOT = tmp_path


def _make_image_file(
    name: str = "test.png",
    color: str = "red",
    size: tuple[int, int] = (4, 4),
) -> SimpleUploadedFile:
    buf = io.BytesIO()
    Image.new("RGB", size, color=color).save(buf, format="PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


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


# ---------------------------------------------------------------------------
# Fixtures partagées pour les tests "rich metadata" (Country, RegionGroup,
# Company spécifiques, Platform, AgeRating, ContentDescriptor, Game enrichis).
# Mutualisées ici pour que tous les tests catalogs puissent les réutiliser.
# `get_or_create` sur les Country/AgeRating/ContentDescriptor car la migration
# 0008 / 0009 / 0006 les pré-seede dans la base de test.
# ---------------------------------------------------------------------------


@pytest.fixture
def country_pl(db) -> Country:
    obj, _ = Country.objects.get_or_create(
        code="PL", defaults={"name": "Poland", "macro_region": "EUROPE"}
    )
    return obj


@pytest.fixture
def country_de(db) -> Country:
    obj, _ = Country.objects.get_or_create(
        code="DE", defaults={"name": "Germany", "macro_region": "EUROPE"}
    )
    return obj


@pytest.fixture
def country_at(db) -> Country:
    obj, _ = Country.objects.get_or_create(
        code="AT", defaults={"name": "Austria", "macro_region": "EUROPE"}
    )
    return obj


@pytest.fixture
def country_ch(db) -> Country:
    obj, _ = Country.objects.get_or_create(
        code="CH", defaults={"name": "Switzerland", "macro_region": "EUROPE"}
    )
    return obj


@pytest.fixture
def country_jp(db) -> Country:
    obj, _ = Country.objects.get_or_create(
        code="JP", defaults={"name": "Japan", "macro_region": "ASIA"}
    )
    return obj


@pytest.fixture
def company_fromsoftware(db) -> Company:
    return Company.objects.create(name="FromSoftware")


@pytest.fixture
def company_bandai(db) -> Company:
    return Company.objects.create(name="Bandai Namco")


@pytest.fixture
def company_sony(db) -> Company:
    return Company.objects.create(name="Sony")


@pytest.fixture
def platform_ps5(db, company_sony) -> Platform:
    return Platform.objects.create(
        name="PlayStation 5", abbreviation="PS5", manufacturer=company_sony
    )


@pytest.fixture
def platform_pc(db) -> Platform:
    return Platform.objects.create(name="PC", abbreviation="PC")


@pytest.fixture
def organization_pegi(db) -> RatingOrganization:
    obj, _ = RatingOrganization.objects.get_or_create(
        code="PEGI", defaults={"name": "Pan European Game Information"}
    )
    return obj


@pytest.fixture
def organization_esrb(db) -> RatingOrganization:
    obj, _ = RatingOrganization.objects.get_or_create(
        code="ESRB", defaults={"name": "Entertainment Software Rating Board"}
    )
    return obj


@pytest.fixture
def age_rating_pegi_18(db, organization_pegi) -> AgeRating:
    return AgeRating.objects.create(organization=organization_pegi, code="18", label="PEGI 18")


@pytest.fixture
def age_rating_esrb_m(db, organization_esrb) -> AgeRating:
    return AgeRating.objects.create(organization=organization_esrb, code="M", label="Mature 17+")


@pytest.fixture
def descriptor_pegi_violence(db, organization_pegi) -> ContentDescriptor:
    return ContentDescriptor.objects.create(
        organization=organization_pegi, code="violence", label="Violence"
    )


@pytest.fixture
def game_elden_ring(db) -> Game:
    return Game.objects.create(
        name="Elden Ring",
        description="Open-world soulslike.",
        category=Game.Category.MAIN_GAME,
        status=Game.Status.RELEASED,
        first_release_year=2022,
    )


@pytest.fixture
def game_shadow_of_erdtree(db, game_elden_ring) -> Game:
    return Game.objects.create(
        name="Shadow of the Erdtree",
        category=Game.Category.DLC,
        first_release_year=2024,
        parent_game=game_elden_ring,
    )
