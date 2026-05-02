import pytest


@pytest.mark.django_db
def test_list_is_public_and_paginated(api_client, game_witcher_3, game_hades):
    response = api_client.get("/api/games/")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 2
    assert {g["slug"] for g in body["results"]} == {"the-witcher-3", "hades"}


@pytest.mark.django_db
def test_detail_returns_nested_relations(api_client, game_witcher_3):
    response = api_client.get("/api/games/the-witcher-3/")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "The Witcher 3"
    assert [g["slug"] for g in data["genres"]] == ["test-rpg"]
    assert [f["slug"] for f in data["franchises"]] == ["the-witcher"]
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
def test_detail_exposes_variants_for_large_image(api_client, game_hades, make_image):
    from catalogs.models import Asset

    Asset.objects.create(
        game=game_hades,
        type=Asset.Type.HERO,
        image=make_image("zag.png", size=(1600, 900)),
    )
    response = api_client.get("/api/games/hades/")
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
    response = api_client.get("/api/games/does-not-exist/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_filter_by_single_genre(api_client, game_witcher_3, game_hades):
    response = api_client.get("/api/games/?genre=test-rpg")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3"}


@pytest.mark.django_db
def test_filter_by_multiple_genres_is_or(api_client, game_witcher_3, game_hades):
    response = api_client.get("/api/games/?genre=test-rpg&genre=test-action")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3", "hades"}


@pytest.mark.django_db
def test_filter_by_franchise(api_client, game_witcher_3, game_hades):
    response = api_client.get("/api/games/?franchise=the-witcher")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3"}


@pytest.mark.django_db
def test_search_on_name(api_client, game_witcher_3, game_hades):
    response = api_client.get("/api/games/?search=witcher")
    assert response.status_code == 200
    slugs = {g["slug"] for g in response.json()["results"]}
    assert slugs == {"the-witcher-3"}


@pytest.mark.django_db
def test_ordering_by_name(api_client, game_witcher_3, game_hades):
    response = api_client.get("/api/games/?ordering=name")
    assert response.status_code == 200
    slugs = [g["slug"] for g in response.json()["results"]]
    # Tri alphabétique par name : "Hades" avant "The Witcher 3"
    assert slugs == ["hades", "the-witcher-3"]


@pytest.mark.django_db
def test_ordering_by_name_desc(api_client, game_witcher_3, game_hades):
    response = api_client.get("/api/games/?ordering=-name")
    assert response.status_code == 200
    slugs = [g["slug"] for g in response.json()["results"]]
    assert slugs == ["the-witcher-3", "hades"]


@pytest.mark.django_db
def test_list_uses_prefetch_related_to_avoid_n_plus_1(
    django_assert_num_queries, api_client, game_witcher_3, game_hades
):
    # 1 count (paginator) + 1 select games + 3 prefetch (genres, franchises, assets) = 5
    with django_assert_num_queries(5):
        api_client.get("/api/games/")
