import pytest
from catalogs.models import Asset, Franchise, Game, Genre, Tag


@pytest.mark.django_db
class TestSlugAutoGeneration:
    def test_genre_slug_generated_from_name(self):
        genre = Genre.objects.create(name="Action RPG")
        assert genre.slug == "action-rpg"

    def test_franchise_slug_generated_from_name(self):
        franchise = Franchise.objects.create(name="The Legend of Zelda")
        assert franchise.slug == "the-legend-of-zelda"

    def test_tag_slug_generated_from_name(self):
        tag = Tag.objects.create(name="Halloween 2026")
        assert tag.slug == "halloween-2026"

    def test_game_slug_generated_from_name(self):
        game = Game.objects.create(name="The Witcher 3")
        assert game.slug == "the-witcher-3"

    def test_custom_slug_is_respected(self):
        game = Game.objects.create(name="Tomb Raider", slug="tomb-raider-1996")
        assert game.slug == "tomb-raider-1996"


@pytest.mark.django_db
class TestStrAndOrdering:
    def test_str_returns_name(self, game_witcher_3):
        assert str(game_witcher_3) == "The Witcher 3"

    def test_genre_meta_ordering_by_name(self):
        Genre.objects.create(name="Z-genre")
        Genre.objects.create(name="A-genre")
        names = list(Genre.objects.values_list("name", flat=True))
        assert names == sorted(names)

    def test_asset_str_includes_type_and_order(self, game_witcher_3):
        asset = game_witcher_3.assets.first()
        assert "The Witcher 3" in str(asset)
        assert "Hero" in str(asset)


@pytest.mark.django_db
def test_asset_default_order_is_zero(game_witcher_3, make_image):
    asset = Asset.objects.create(
        game=game_witcher_3,
        type=Asset.Type.SCREENSHOT,
        image=make_image("screen.png"),
    )
    assert asset.order == 0


@pytest.mark.django_db
def test_game_can_have_multiple_genres_and_franchises(genre_rpg, genre_action, franchise_witcher):
    game = Game.objects.create(name="Crossover")
    game.genres.add(genre_rpg, genre_action)
    game.franchises.add(franchise_witcher)
    assert game.genres.count() == 2
    assert game.franchises.count() == 1


@pytest.mark.django_db
def test_game_can_have_multiple_tags(tag_indie):
    other_tag = Tag.objects.create(name="Multijoueur")
    game = Game.objects.create(name="Tagged Game")
    game.tags.add(tag_indie, other_tag)
    assert game.tags.count() == 2
    assert set(game.tags.values_list("slug", flat=True)) == {"test-indie", "multijoueur"}
