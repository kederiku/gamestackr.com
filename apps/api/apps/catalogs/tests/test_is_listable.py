"""`Game.is_listable` — dénormalisation de la listabilité (browse sans JOIN+DISTINCT).

Couvre : le calcul (`compute_is_listable`), la maintenance par signaux (pre_save
Game + post_save/delete Playlist), et le filtrage du browse via `GameService`.
"""

import pytest
from catalogs.models import Game, GameAgeRating, GameRelease
from catalogs.services import GameService
from streaming.models import Creator, Playlist


@pytest.fixture
def creator(db) -> Creator:
    return Creator.objects.create(
        name="Listable Creator",
        channel_url="https://youtube.com/@listable",
    )


def _dlc(**kwargs) -> Game:
    return Game.objects.create(
        name=kwargs.pop("name", "Some DLC"), category=Game.Category.DLC, **kwargs
    )


# --------------------------------------------------------------------------- #
# Calcul à la création (signal pre_save Game)                                  #
# --------------------------------------------------------------------------- #


@pytest.mark.django_db
def test_main_game_is_listable_on_create():
    game = Game.objects.create(name="Main", category=Game.Category.MAIN_GAME)
    assert game.is_listable is True
    game.refresh_from_db()
    assert game.is_listable is True


@pytest.mark.django_db
def test_collection_is_listable_on_create():
    game = Game.objects.create(name="Compil", category=Game.Category.COLLECTION)
    game.refresh_from_db()
    assert game.is_listable is True


@pytest.mark.django_db
def test_dlc_without_playlist_is_not_listable():
    dlc = _dlc()
    dlc.refresh_from_db()
    assert dlc.is_listable is False


# --------------------------------------------------------------------------- #
# Maintenance par les signaux Playlist (streaming)                            #
# --------------------------------------------------------------------------- #


@pytest.mark.django_db
def test_dlc_becomes_listable_when_visible_playlist_added(creator):
    dlc = _dlc()
    Playlist.objects.create(name="Walk", creator=creator, game=dlc, is_visible=True)
    dlc.refresh_from_db()
    assert dlc.is_listable is True


@pytest.mark.django_db
def test_dlc_not_listable_with_only_hidden_playlist(creator):
    dlc = _dlc()
    Playlist.objects.create(name="Hidden", creator=creator, game=dlc, is_visible=False)
    dlc.refresh_from_db()
    assert dlc.is_listable is False


@pytest.mark.django_db
def test_toggling_playlist_visibility_updates_listable(creator):
    dlc = _dlc()
    playlist = Playlist.objects.create(name="Walk", creator=creator, game=dlc, is_visible=True)
    dlc.refresh_from_db()
    assert dlc.is_listable is True

    playlist.is_visible = False
    playlist.save()
    dlc.refresh_from_db()
    assert dlc.is_listable is False

    playlist.is_visible = True
    playlist.save()
    dlc.refresh_from_db()
    assert dlc.is_listable is True


@pytest.mark.django_db
def test_deleting_visible_playlist_unlists_dlc(creator):
    dlc = _dlc()
    playlist = Playlist.objects.create(name="Walk", creator=creator, game=dlc, is_visible=True)
    dlc.refresh_from_db()
    assert dlc.is_listable is True

    playlist.delete()
    dlc.refresh_from_db()
    assert dlc.is_listable is False


@pytest.mark.django_db
def test_main_game_stays_listable_when_playlist_removed(creator):
    """Un MAIN_GAME reste listable indépendamment de ses playlists."""
    game = Game.objects.create(name="Main", category=Game.Category.MAIN_GAME)
    playlist = Playlist.objects.create(name="P", creator=creator, game=game, is_visible=True)
    playlist.delete()
    game.refresh_from_db()
    assert game.is_listable is True


# --------------------------------------------------------------------------- #
# Changement de catégorie (signal pre_save Game)                              #
# --------------------------------------------------------------------------- #


@pytest.mark.django_db
def test_changing_category_to_main_game_makes_listable():
    dlc = _dlc()
    dlc.refresh_from_db()
    assert dlc.is_listable is False

    dlc.category = Game.Category.MAIN_GAME
    dlc.save()
    dlc.refresh_from_db()
    assert dlc.is_listable is True


# --------------------------------------------------------------------------- #
# compute_is_listable() (unité)                                               #
# --------------------------------------------------------------------------- #


@pytest.mark.django_db
def test_compute_is_listable_unsaved_dlc_is_false():
    # Sans pk, la part « playlist visible » ne peut pas être évaluée → False.
    assert Game(name="x", category=Game.Category.DLC).compute_is_listable() is False
    assert Game(name="x", category=Game.Category.MAIN_GAME).compute_is_listable() is True


# --------------------------------------------------------------------------- #
# Browse : GameService.list_queryset()                                        #
# --------------------------------------------------------------------------- #


@pytest.mark.django_db
def test_list_queryset_filters_on_is_listable(creator):
    main = Game.objects.create(name="Main Game", category=Game.Category.MAIN_GAME)
    dlc_listed = _dlc(name="DLC With Playlist")
    Playlist.objects.create(name="P", creator=creator, game=dlc_listed, is_visible=True)
    _dlc(name="DLC Orphan")  # pas de playlist → non listable
    # Listable mais DÉPUBLIÉ → exclu par `.published()` (orthogonal à is_listable).
    Game.objects.create(
        name="Unpublished Main", category=Game.Category.MAIN_GAME, published_at=None
    )

    names = {g.name for g in GameService.list_queryset()}
    assert names == {"Main Game", "DLC With Playlist"}
    assert main.name in names


@pytest.mark.django_db
def test_list_queryset_no_duplicate_with_multiple_playlists(creator):
    """Régression : l'ancien queryset JOINait les playlists et avait besoin de
    `.distinct()` (un jeu à 2 playlists visibles apparaissait 2×). Le filtre sur
    `is_listable` ne JOIN plus → aucune duplication, `.distinct()` supprimé."""
    dlc = _dlc(name="Multi Playlist DLC")
    Playlist.objects.create(name="P1", creator=creator, game=dlc, is_visible=True)
    Playlist.objects.create(name="P2", creator=creator, game=dlc, is_visible=True)

    rows = list(GameService.list_queryset())
    assert [g.name for g in rows].count("Multi Playlist DLC") == 1


@pytest.mark.django_db
def test_taxonomy_counts_and_franchise_years_match_public_games(
    api_client, creator, genre_action, franchise_witcher, tag_indie, platform_pc, age_rating_pegi_18
):
    main = Game.objects.create(name="Main", first_release_year=2015)
    listed = _dlc(name="DLC with playlist", first_release_year=2017)
    Playlist.objects.create(name="Walk", creator=creator, game=listed)
    unpublished = Game.objects.create(name="Draft", published_at=None, first_release_year=2025)
    orphan = _dlc(name="Orphan", first_release_year=2010)
    for game in (main, listed, unpublished, orphan):
        game.genres.add(genre_action)
        game.franchises.add(franchise_witcher)
        game.tags.add(tag_indie)
        GameAgeRating.objects.create(game=game, age_rating=age_rating_pegi_18)
        GameRelease.objects.create(game=game, platform=platform_pc, is_worldwide=True)
    # Deux éditions sur une plateforme ne comptent que pour un jeu.
    GameRelease.objects.create(game=main, platform=platform_pc, is_worldwide=True, edition="Deluxe")

    for path, param, taxonomy in (
        ("genres", "genre", genre_action),
        ("franchises", "franchise", franchise_witcher),
        ("tags", "tag", tag_indie),
        ("platforms", "platform", platform_pc),
        ("age-ratings", "age_rating", age_rating_pegi_18),
    ):
        games = api_client.get("/v1/games/", {param: taxonomy.pk}).json()["results"]
        assert {game["id"] for game in games} == {main.pk, listed.pk}
        items = [api_client.get(f"/v1/{path}/{taxonomy.slug}/").json()]
        if path in ("genres", "franchises", "tags"):
            index = api_client.get(f"/v1/{path}/").json()["results"]
            items.append(next(item for item in index if item["id"] == taxonomy.pk))
        for item in items:
            assert item["games_count"] == 2, path
            if path == "franchises":
                assert item["first_release_year"] == 2015
                assert item["last_release_year"] == 2017


@pytest.mark.django_db
@pytest.mark.parametrize("path", ["/v1/genres/", "/v1/genres/test-action/"])
def test_taxonomy_etag_changes_when_dlc_becomes_listable(api_client, creator, genre_action, path):
    dlc = _dlc()
    dlc.genres.add(genre_action)
    before = api_client.get(path)

    Playlist.objects.create(name="Walk", creator=creator, game=dlc)

    after = api_client.get(path, HTTP_IF_NONE_MATCH=before["ETag"])
    assert after.status_code == 200
    body = after.json()
    genre = body["results"][0] if "results" in body else body
    assert genre["games_count"] == 1
    assert api_client.get(path, HTTP_IF_NONE_MATCH=after["ETag"]).status_code == 304
