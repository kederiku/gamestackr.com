from base64 import b64encode

import pytest

from testing.factories import GameFactory


@pytest.mark.django_db
def test_list_is_public_and_paginated(api_client, game_witcher_3, game_hades):
    response = api_client.get("/v1/games/")
    assert response.status_code == 200
    body = response.json()
    # CursorPagination ne renvoie pas de `count` (perf O(log N) vs O(N)).
    assert {g["slug"] for g in body["results"]} == {"the-witcher-3", "hades"}
    assert "next" in body
    assert "previous" in body


@pytest.mark.django_db
def test_detail_returns_nested_relations(api_client, game_witcher_3):
    response = api_client.get("/v1/games/the-witcher-3/")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "The Witcher 3"
    assert [g["slug"] for g in data["genres"]] == ["test-rpg"]
    assert [f["slug"] for f in data["franchises"]] == ["the-witcher"]
    # Tags exposés dans le payload même quand la liste est vide (cohérence client).
    assert data["tags"] == []
    assert len(data["assets"]) == 1
    asset = data["assets"][0]
    assert asset["type"] == "HERO"
    image_url = asset["image"]
    assert image_url.endswith(".png")
    # Path attendu : games/<bucket>/<game_id>/hero_0.png
    assert f"/games/00000-00999/{game_witcher_3.id}/hero_0.png" in image_url
    # Métadonnées d'image (générées au save())
    assert asset["width"] == 4
    assert asset["height"] == 4
    assert asset["blurhash"]
    # Original 4x4 < toutes les largeurs cibles (no-upscale) → chaque format
    # est exposé mais avec un dict vide. Le client peut alors retomber sur
    # `image` (l'original) sans branche conditionnelle.
    assert asset["variants"] == {"avif": {}, "webp": {}}


@pytest.mark.django_db(transaction=True)
def test_asset_urls_are_absolute(api_client, game_hades, make_image):
    """Régression : les URLs des variantes (et de l'`image`) doivent être absolues
    (avec scheme + host), sinon mobile et web cross-origin ne peuvent pas les
    fetcher → seul le blurhash s'affiche.
    """
    from catalogs.models import Asset

    Asset.objects.create(
        game=game_hades,
        type=Asset.Type.HERO,
        image=make_image("zag.png", size=(1600, 900)),
    )
    response = api_client.get("/v1/games/hades/")
    asset = response.json()["assets"][0]

    assert asset["image"].startswith(("http://", "https://"))
    assert "/media/" in asset["image"]
    for fmt_urls in asset["variants"].values():
        assert fmt_urls, "variantes attendues pour un original 1600x900"
        for url in fmt_urls.values():
            assert url.startswith(("http://", "https://"))
            assert "/media/" in url


@pytest.mark.django_db(transaction=True)
def test_detail_exposes_variants_for_large_image(api_client, game_hades, make_image):
    from catalogs.models import Asset

    Asset.objects.create(
        game=game_hades,
        type=Asset.Type.HERO,
        image=make_image("zag.png", size=(1600, 900)),
    )
    response = api_client.get("/v1/games/hades/")
    assert response.status_code == 200
    asset = response.json()["assets"][0]
    assert asset["width"] == 1600
    assert asset["height"] == 900
    # Structure : un dict par format, chacun contenant les largeurs disponibles.
    assert set(asset["variants"].keys()) == {"avif", "webp"}
    for fmt in ("avif", "webp"):
        assert set(asset["variants"][fmt].keys()) == {"320", "640", "1280"}
        for url in asset["variants"][fmt].values():
            assert url.endswith(f".{fmt}")


@pytest.mark.django_db
def test_detail_unknown_slug_returns_404(api_client):
    response = api_client.get("/v1/games/does-not-exist/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_filter_by_single_genre_id(api_client, game_witcher_3, game_hades, genre_rpg):
    response = api_client.get(f"/v1/games/?genre={genre_rpg.id}")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3"}


@pytest.mark.django_db
def test_filter_by_multiple_genre_ids_is_or(
    api_client, game_witcher_3, game_hades, genre_rpg, genre_action
):
    response = api_client.get(f"/v1/games/?genre={genre_rpg.id}&genre={genre_action.id}")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3", "hades"}


@pytest.mark.django_db
def test_filter_by_franchise_id(api_client, game_witcher_3, game_hades, franchise_witcher):
    response = api_client.get(f"/v1/games/?franchise={franchise_witcher.id}")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3"}


@pytest.mark.django_db
@pytest.mark.parametrize("ordering", ["first_release_year", "-first_release_year"])
def test_franchise_cursor_keeps_undated_games_last(api_client, franchise_witcher, ordering):
    dated = [GameFactory(first_release_year=year) for year in range(2000, 2020)]
    undated = GameFactory.create_batch(20, first_release_year=None)
    franchise_witcher.games.add(*dated, *undated)
    GameFactory(first_release_year=2005)  # Hors franchise

    first = api_client.get(
        "/v1/games/", {"franchise": franchise_witcher.id, "ordering": ordering}
    ).json()
    assert first["next"]
    second = api_client.get(first["next"]).json()
    expected = dated if ordering == "first_release_year" else dated[::-1]
    assert [game["id"] for game in first["results"]] == [game.id for game in expected]
    assert [game["id"] for game in second["results"]] == [game.id for game in undated[::-1]]
    assert all(game["first_release_year"] is None for game in second["results"])
    assert second["next"] is None
    assert api_client.get(second["previous"]).json()["results"] == first["results"]


@pytest.mark.django_db
def test_year_ordering_accepts_legacy_undated_cursor(api_client):
    # L'ancien tri croissant de MariaDB plaçait les NULL avant les années connues.
    GameFactory.create_batch(20, first_release_year=None)
    dated = GameFactory(first_release_year=2015)
    cursor = b64encode(b"p=None").decode()
    response = api_client.get("/v1/games/", {"ordering": "first_release_year", "cursor": cursor})
    assert response.status_code == 200
    assert [game["id"] for game in response.json()["results"]] == [dated.id]


@pytest.mark.django_db
def test_filter_by_unknown_genre_id_returns_empty(api_client, game_witcher_3):
    response = api_client.get("/v1/games/?genre=999999")
    # Filtre invalide → 400 (django-filter rejette les FK inexistantes).
    assert response.status_code == 400


@pytest.mark.django_db
def test_search_on_name(api_client, game_witcher_3, game_hades):
    response = api_client.get("/v1/games/?search=witcher")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3"}


@pytest.mark.django_db
def test_ordering_by_name(api_client, game_witcher_3, game_hades):
    response = api_client.get("/v1/games/?ordering=name")
    assert response.status_code == 200
    slugs = [g["slug"] for g in response.json()["results"]]
    # Tri alphabétique par name : "Hades" avant "The Witcher 3"
    assert slugs == ["hades", "the-witcher-3"]


@pytest.mark.django_db
def test_ordering_by_name_desc(api_client, game_witcher_3, game_hades):
    response = api_client.get("/v1/games/?ordering=-name")
    assert response.status_code == 200
    slugs = [g["slug"] for g in response.json()["results"]]
    assert slugs == ["the-witcher-3", "hades"]


@pytest.mark.django_db
def test_list_uses_prefetch_related_to_avoid_n_plus_1(
    django_assert_num_queries, api_client, game_witcher_3, game_hades
):
    # ETag : 5 aggregates MAX(updated_at) sur Game/GameCompany/GameRelease/
    # GameAgeRating/Playlist (subquery corrélée via `game__in=queryset`,
    # pas de SELECT pks préalable). Puis 1 select games + 4 prefetch (genres,
    # assets, releases avec platform via select_related, age_ratings avec
    # AgeRating.organization via select_related). Cursor pagination ne fait
    # pas de COUNT. Playlist est dans le calcul d'ETag car ajouter/supprimer
    # une playlist peut faire apparaître/disparaître un DLC orphelin.
    with django_assert_num_queries(10):
        api_client.get("/v1/games/")


@pytest.mark.django_db
def test_filter_by_tag_id(api_client, game_witcher_3, game_hades, tag_indie):
    game_hades.tags.add(tag_indie)
    response = api_client.get(f"/v1/games/?tag={tag_indie.id}")
    assert response.status_code == 200
    body = response.json()
    assert len(body["results"]) == 1
    assert body["results"][0]["slug"] == "hades"


@pytest.mark.django_db
def test_filter_by_multiple_tag_ids_is_or(api_client, game_witcher_3, game_hades, tag_indie):
    other_tag = type(tag_indie).objects.create(name="Test Multi")
    game_witcher_3.tags.add(other_tag)
    game_hades.tags.add(tag_indie)
    response = api_client.get(f"/v1/games/?tag={tag_indie.id}&tag={other_tag.id}")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3", "hades"}


@pytest.mark.django_db
def test_combining_filters_does_not_duplicate(
    api_client, game_witcher_3, genre_rpg, genre_action, tag_indie
):
    # The Witcher 3 a déjà genre `test-rpg`. Lui ajouter un 2e genre + un tag.
    game_witcher_3.genres.add(genre_action)
    game_witcher_3.tags.add(tag_indie)
    # Sans `.distinct()` sur le viewset, ce filtre OR sur deux genres + un tag
    # ferait ressortir le jeu plusieurs fois (multiplication des JOINs M2M).
    response = api_client.get(
        f"/v1/games/?genre={genre_rpg.id}&genre={genre_action.id}&tag={tag_indie.id}"
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body["results"]) == 1
    assert [g["slug"] for g in body["results"]] == ["the-witcher-3"]
