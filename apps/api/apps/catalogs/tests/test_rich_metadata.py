"""Tests pour l'enrichissement de la fiche Game : Company, Platform, GameRelease,
AgeRating, ContentDescriptor, GameAgeRating + parent_game / category / status /
first_release_year, et les nouveaux endpoints + filtres.

Les fixtures (country_*, company_*, platform_*, age_rating_*, game_elden_ring,
etc.) sont définies dans `conftest.py` pour être partagées avec les autres
tests catalogs."""

import pytest
from catalogs.models import (
    AgeRating,
    Company,
    ContentDescriptor,
    Game,
    GameAgeRating,
    GameCompany,
    GameExternalLink,
    GameRelease,
    Platform,
    RegionGroup,
    ReleaseAsset,
)
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from streaming.models import Creator, Playlist, Video

# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestCompanyAndPlatform:
    def test_company_slug_auto_generated(self):
        c = Company.objects.create(name="CD Projekt Red")
        assert c.slug == "cd-projekt-red"

    def test_platform_with_manufacturer(self, platform_ps5, company_sony):
        assert platform_ps5.manufacturer == company_sony
        assert platform_ps5.abbreviation == "PS5"

    def test_platform_manufacturer_set_null_on_company_delete(self, platform_ps5, company_sony):
        company_sony.delete()
        platform_ps5.refresh_from_db()
        assert platform_ps5.manufacturer is None

    def test_platform_release_year_optional(self, company_sony):
        # Champ nullable — un PC type "perpétuel" peut être laissé sans année.
        p_pc = Platform.objects.create(name="PC", manufacturer=None)
        assert p_pc.release_year is None
        # Mais le champ accepte les années.
        p_ps5 = Platform.objects.create(
            name="PlayStation 5 Test", manufacturer=company_sony, release_year=2020
        )
        assert p_ps5.release_year == 2020

    def test_platform_serializer_exposes_release_year(self, api_client, platform_ps5):
        platform_ps5.release_year = 2020
        platform_ps5.save(update_fields=["release_year"])
        response = api_client.get("/v1/platforms/")
        assert response.status_code == 200
        body = response.json()["results"]
        ps5 = next(p for p in body if p["slug"] == platform_ps5.slug)
        assert ps5["release_year"] == 2020


@pytest.mark.django_db
class TestGameCompany:
    def test_role_choices(self, game_elden_ring, company_fromsoftware):
        link = GameCompany.objects.create(
            game=game_elden_ring,
            company=company_fromsoftware,
            role=GameCompany.Role.DEVELOPER,
        )
        assert link.role == "DEVELOPER"

    def test_unique_together_on_game_company_role(self, game_elden_ring, company_fromsoftware):
        GameCompany.objects.create(
            game=game_elden_ring,
            company=company_fromsoftware,
            role=GameCompany.Role.DEVELOPER,
        )
        with pytest.raises(IntegrityError):
            GameCompany.objects.create(
                game=game_elden_ring,
                company=company_fromsoftware,
                role=GameCompany.Role.DEVELOPER,
            )

    def test_same_company_two_roles_allowed(self, game_elden_ring, company_fromsoftware):
        GameCompany.objects.create(
            game=game_elden_ring,
            company=company_fromsoftware,
            role=GameCompany.Role.DEVELOPER,
        )
        # Même company en publisher → autorisé (FromSoft co-publie Elden Ring)
        GameCompany.objects.create(
            game=game_elden_ring,
            company=company_fromsoftware,
            role=GameCompany.Role.PUBLISHER,
        )
        assert game_elden_ring.companies.count() == 2


@pytest.mark.django_db
class TestGameRelease:
    def test_release_default_status_is_released(self, game_elden_ring, platform_ps5):
        release = GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, is_worldwide=True
        )
        assert release.status == "RELEASED"
        assert release.is_worldwide is True
        assert release.countries_hash == "WW"

    def test_unique_together_on_worldwide_release(self, game_elden_ring, platform_ps5):
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5, is_worldwide=True)
        with pytest.raises(IntegrityError):
            GameRelease.objects.create(
                game=game_elden_ring, platform=platform_ps5, is_worldwide=True
            )

    def test_worldwide_and_country_specific_release_coexist(
        self, game_elden_ring, platform_ps5, country_pl, country_de
    ):
        # Une release mondiale ET une release polonaise spécifique pour le même jeu/plateforme
        # → autorisé car countries_hash diffère ("WW" vs "PL")
        ww = GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, is_worldwide=True
        )
        pl = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        pl.countries.add(country_pl)
        pl.refresh_from_db()
        assert ww.countries_hash == "WW"
        assert pl.countries_hash == "PL"
        assert game_elden_ring.releases.count() == 2

    def test_dach_release_hash_is_canonical(
        self, game_elden_ring, platform_ps5, country_de, country_at, country_ch
    ):
        # Le hash est calculé sur les codes triés alphabétiquement.
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_ch, country_at, country_de)  # ordre random
        release.refresh_from_db()
        assert release.countries_hash == "AT-CH-DE"

    # --- K1 : invariant is_worldwide XOR countries via clean() ---

    def test_clean_worldwide_with_countries_is_invalid(
        self, game_elden_ring, platform_ps5, country_pl
    ):
        # Une release mondiale ne doit pas cibler de pays.
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_pl)
        release.is_worldwide = True
        with pytest.raises(ValidationError) as exc:
            release.full_clean()
        assert "is_worldwide" in exc.value.message_dict

    def test_clean_not_worldwide_without_countries_is_invalid(self, game_elden_ring, platform_ps5):
        # Une release non mondiale sans aucun pays (état fantôme) est invalide.
        release = GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, is_worldwide=False
        )
        with pytest.raises(ValidationError) as exc:
            release.full_clean()
        assert "countries" in exc.value.message_dict

    def test_clean_worldwide_without_countries_is_valid(self, game_elden_ring, platform_ps5):
        release = GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, is_worldwide=True
        )
        release.full_clean()  # ne doit pas lever

    def test_clean_country_specific_with_countries_is_valid(
        self, game_elden_ring, platform_ps5, country_pl
    ):
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_pl)
        release.full_clean()  # ne doit pas lever

    def test_clean_on_unsaved_instance_does_not_raise(self, game_elden_ring, platform_ps5):
        # Création (pk=None) : la M2M countries n'est pas accessible → on ne lève
        # pas (les pays sont ajoutés après le save, cf. flux admin/seed).
        release = GameRelease(game=game_elden_ring, platform=platform_ps5, is_worldwide=False)
        release.full_clean(exclude=("countries_hash",))  # ne doit pas lever sur l'invariant


@pytest.mark.django_db
class TestAgeRatingAndDescriptor:
    def test_age_rating_slug_composite(self, age_rating_pegi_18):
        assert age_rating_pegi_18.slug == "pegi-18"

    def test_descriptor_slug_composite(self, descriptor_pegi_violence):
        assert descriptor_pegi_violence.slug == "pegi-violence"

    def test_unique_together_on_organization_code(self, organization_pegi):
        AgeRating.objects.create(organization=organization_pegi, code="18", label="PEGI 18")
        with pytest.raises(IntegrityError):
            AgeRating.objects.create(organization=organization_pegi, code="18", label="duplicate")

    def test_game_age_rating_with_descriptors(
        self, game_elden_ring, age_rating_pegi_18, descriptor_pegi_violence
    ):
        rating = GameAgeRating.objects.create(game=game_elden_ring, age_rating=age_rating_pegi_18)
        rating.descriptors.add(descriptor_pegi_violence)
        assert game_elden_ring.age_ratings.count() == 1
        assert rating.descriptors.first() == descriptor_pegi_violence

    def test_age_rating_accepts_svg_image(self, organization_pegi):
        from django.core.files.uploadedfile import SimpleUploadedFile

        svg_bytes = b'<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="red"/></svg>'
        rating = AgeRating(organization=organization_pegi, code="16", label="PEGI 16")
        rating.image = SimpleUploadedFile("pegi-16.svg", svg_bytes, content_type="image/svg+xml")
        # full_clean exécute les validators custom — ne doit pas raise pour un SVG.
        rating.full_clean()
        rating.save()
        assert rating.image.name.endswith(".svg")

    def test_descriptor_accepts_svg_image(self, organization_pegi):
        from django.core.files.uploadedfile import SimpleUploadedFile

        svg_bytes = b'<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>'
        desc = ContentDescriptor(organization=organization_pegi, code="violence", label="Violence")
        desc.image = SimpleUploadedFile("violence.svg", svg_bytes, content_type="image/svg+xml")
        desc.full_clean()
        desc.save()
        assert desc.image.name.endswith(".svg")

    def test_age_rating_rejects_text_file_with_svg_extension(self, organization_pegi):
        from django.core.exceptions import ValidationError
        from django.core.files.uploadedfile import SimpleUploadedFile

        # Si on ment sur l'extension, le sniff "<svg" doit catch.
        rating = AgeRating(organization=organization_pegi, code="3", label="PEGI 3")
        rating.image = SimpleUploadedFile(
            "fake.svg", b"this is not svg", content_type="image/svg+xml"
        )
        with pytest.raises(ValidationError):
            rating.full_clean()

    def test_age_rating_still_accepts_png(self, make_image, organization_esrb):
        # Régression : on n'a pas cassé l'upload raster classique en passant
        # de ImageField à FileField+validator.
        rating = AgeRating(organization=organization_esrb, code="T", label="Teen")
        rating.image = make_image("teen.png")
        rating.full_clean()
        rating.save()
        assert rating.image.name.endswith(".png")


@pytest.mark.django_db
class TestGameExtensions:
    def test_game_default_category_main_game(self, game_elden_ring):
        assert game_elden_ring.category == "MAIN_GAME"

    def test_dlc_can_have_parent_game(self, game_shadow_of_erdtree, game_elden_ring):
        assert game_shadow_of_erdtree.parent_game == game_elden_ring
        assert game_shadow_of_erdtree.category == "DLC"

    def test_parent_game_set_null_on_parent_delete(self, game_shadow_of_erdtree, game_elden_ring):
        game_elden_ring.delete()
        game_shadow_of_erdtree.refresh_from_db()
        assert game_shadow_of_erdtree.parent_game is None
        assert game_shadow_of_erdtree.category == "DLC"  # category n'est pas affecté

    def test_children_reverse_relation(self, game_elden_ring, game_shadow_of_erdtree):
        children = list(game_elden_ring.children.all())
        assert children == [game_shadow_of_erdtree]


@pytest.mark.django_db
class TestGameCollections:
    """Compilations / collections (UNCHARTED: The Nathan Drake Collection)."""

    def test_collection_contains_included_games(self):
        coll = Game.objects.create(name="UNCHARTED Collection", category="COLLECTION")
        u1 = Game.objects.create(name="Uncharted 1")
        u2 = Game.objects.create(name="Uncharted 2")
        u3 = Game.objects.create(name="Uncharted 3")
        coll.included_games.add(u1, u2, u3)
        assert set(coll.included_games.values_list("name", flat=True)) == {
            "Uncharted 1",
            "Uncharted 2",
            "Uncharted 3",
        }

    def test_reverse_part_of_collections(self):
        coll = Game.objects.create(name="UNCHARTED Collection", category="COLLECTION")
        u1 = Game.objects.create(name="Uncharted 1")
        coll.included_games.add(u1)
        # Reverse : depuis le jeu contenu, on remonte ses compilations parents.
        assert list(u1.part_of_collections.values_list("name", flat=True)) == [
            "UNCHARTED Collection"
        ]

    def test_same_game_in_multiple_collections(self):
        # Cas Mass Effect 1 → présent dans ME Trilogy ET ME Legendary Edition.
        # Validation que la M2M permet la cardinalité plusieurs-à-plusieurs.
        me1 = Game.objects.create(name="Mass Effect")
        trilogy = Game.objects.create(name="Mass Effect Trilogy", category="COLLECTION")
        legendary = Game.objects.create(name="Mass Effect Legendary Edition", category="COLLECTION")
        trilogy.included_games.add(me1)
        legendary.included_games.add(me1)
        parents = set(me1.part_of_collections.values_list("name", flat=True))
        assert parents == {"Mass Effect Trilogy", "Mass Effect Legendary Edition"}


@pytest.mark.django_db
class TestGameCollectionEndpoints:
    """API : la fiche Detail expose included_games / part_of_collections et
    playlists_count ; la list inclut bien les COLLECTION sans playlist."""

    def test_detail_exposes_included_games_and_reverse(self, api_client):
        coll = Game.objects.create(name="UNCHARTED Collection", category="COLLECTION")
        u1 = Game.objects.create(name="Uncharted 1")
        u2 = Game.objects.create(name="Uncharted 2")
        coll.included_games.add(u1, u2)

        # Fiche collection : liste les jeux inclus.
        response = api_client.get(f"/v1/games/{coll.slug}/")
        assert response.status_code == 200
        body = response.json()
        included_slugs = {g["slug"] for g in body["included_games"]}
        assert included_slugs == {u1.slug, u2.slug}
        assert body["part_of_collections"] == []

        # Fiche d'un jeu contenu : remonte la compilation parent.
        response = api_client.get(f"/v1/games/{u1.slug}/")
        body = response.json()
        parents = [g["slug"] for g in body["part_of_collections"]]
        assert parents == [coll.slug]

    def test_detail_exposes_playlists_count(self, api_client, game_elden_ring):
        creator = Creator.objects.create(name="Test", channel_url="https://yt/test")
        Playlist.objects.create(name="A", creator=creator, game=game_elden_ring)
        Playlist.objects.create(name="B", creator=creator, game=game_elden_ring)
        response = api_client.get(f"/v1/games/{game_elden_ring.slug}/")
        assert response.json()["playlists_count"] == 2

    def test_detail_exposes_external_links(self, api_client, game_elden_ring):
        GameExternalLink.objects.create(
            game=game_elden_ring,
            kind=GameExternalLink.Kind.STEAM,
            url="https://store.steampowered.com/app/1245620/",
        )
        GameExternalLink.objects.create(
            game=game_elden_ring,
            kind=GameExternalLink.Kind.WIKIPEDIA,
            url="https://fr.wikipedia.org/wiki/Elden_Ring",
        )
        response = api_client.get(f"/v1/games/{game_elden_ring.slug}/")
        body = response.json()
        kinds = sorted(link["kind"] for link in body["external_links"])
        assert kinds == ["STEAM", "WIKIPEDIA"]

    def test_detail_external_links_empty_by_default(self, api_client, game_elden_ring):
        # Champ optionnel : pas de lien externe seedé = liste vide (jamais
        # `null` côté API, le front peut itérer directement sans check).
        response = api_client.get(f"/v1/games/{game_elden_ring.slug}/")
        assert response.json()["external_links"] == []

    def test_detail_total_playlists_duration_seconds(self, api_client, game_elden_ring):
        creator = Creator.objects.create(name="C1", channel_url="https://yt/c1")
        p1 = Playlist.objects.create(name="P1", creator=creator, game=game_elden_ring)
        p2 = Playlist.objects.create(name="P2", creator=creator, game=game_elden_ring)
        # P1 : 2 vidéos = 1800 + 1200 = 3000s
        Video.objects.create(playlist=p1, youtube_id="vid1", title="V1", duration_seconds=1800)
        Video.objects.create(playlist=p1, youtube_id="vid2", title="V2", duration_seconds=1200)
        # P2 : 1 vidéo = 600s
        Video.objects.create(playlist=p2, youtube_id="vid3", title="V3", duration_seconds=600)
        # Total attendu : 3000 + 600 = 3600s (= 1h)
        response = api_client.get(f"/v1/games/{game_elden_ring.slug}/")
        assert response.json()["total_playlists_duration_seconds"] == 3600

    def test_detail_duration_excludes_invisible_playlists(self, api_client, game_elden_ring):
        # Cohérence avec playlists_count : on n'agrège que les playlists
        # is_visible=True (ne pas compter du contenu masqué dans la durée).
        creator = Creator.objects.create(name="C", channel_url="https://yt/c")
        visible = Playlist.objects.create(
            name="V",
            creator=creator,
            game=game_elden_ring,
            is_visible=True,
        )
        hidden = Playlist.objects.create(
            name="H",
            creator=creator,
            game=game_elden_ring,
            is_visible=False,
        )
        Video.objects.create(playlist=visible, youtube_id="v1", title="V1", duration_seconds=900)
        Video.objects.create(playlist=hidden, youtube_id="h1", title="H1", duration_seconds=999)
        response = api_client.get(f"/v1/games/{game_elden_ring.slug}/")
        # Seule la playlist visible compte → 900s, pas 1899s.
        assert response.json()["total_playlists_duration_seconds"] == 900

    def test_detail_duration_null_when_no_playlists(self, api_client, game_elden_ring):
        # Pas de playlist visible attachée → null (le front fallback à ne rien
        # afficher dans la meta line du hero).
        response = api_client.get(f"/v1/games/{game_elden_ring.slug}/")
        assert response.json()["total_playlists_duration_seconds"] is None

    def test_empty_collection_visible_in_list(self, api_client):
        # Une COLLECTION sans playlist propre doit rester dans le browse :
        # c'est un produit commercial notable même sans contenu créateur.
        Game.objects.create(name="UNCHARTED Collection", category="COLLECTION")
        response = api_client.get("/v1/games/")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert "uncharted-collection" in slugs


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestCompanyEndpoint:
    def test_list_companies(self, api_client, company_fromsoftware, company_bandai):
        response = api_client.get("/v1/companies/")
        assert response.status_code == 200
        slugs = {c["slug"] for c in response.json()["results"]}
        assert "fromsoftware" in slugs
        assert "bandai-namco" in slugs

    def test_retrieve_company_by_slug(self, api_client, company_fromsoftware):
        response = api_client.get("/v1/companies/fromsoftware/")
        assert response.status_code == 200
        assert response.json()["name"] == "FromSoftware"


@pytest.mark.django_db
class TestPlatformEndpoint:
    def test_list_platforms(self, api_client, platform_ps5, platform_pc):
        response = api_client.get("/v1/platforms/")
        assert response.status_code == 200
        slugs = {p["slug"] for p in response.json()["results"]}
        assert {"playstation-5", "pc"} <= slugs

    def test_retrieve_platform_with_manufacturer(self, api_client, platform_ps5, company_sony):
        response = api_client.get("/v1/platforms/playstation-5/")
        assert response.status_code == 200
        body = response.json()
        assert body["abbreviation"] == "PS5"
        assert body["manufacturer"]["slug"] == "sony"


@pytest.mark.django_db
class TestAgeRatingEndpoint:
    def test_list_age_ratings(self, api_client, age_rating_pegi_18, age_rating_esrb_m):
        response = api_client.get("/v1/age-ratings/")
        assert response.status_code == 200
        slugs = {r["slug"] for r in response.json()["results"]}
        assert "pegi-18" in slugs
        assert "esrb-m" in slugs

    def test_filter_by_organization(self, api_client, age_rating_pegi_18, age_rating_esrb_m):
        response = api_client.get("/v1/age-ratings/?organization=PEGI")
        assert response.status_code == 200
        slugs = [r["slug"] for r in response.json()["results"]]
        assert slugs == ["pegi-18"]


@pytest.mark.django_db
class TestContentDescriptorEndpoint:
    def test_list_descriptors(self, api_client, descriptor_pegi_violence):
        response = api_client.get("/v1/content-descriptors/")
        assert response.status_code == 200
        slugs = {d["slug"] for d in response.json()["results"]}
        assert "pegi-violence" in slugs


# ---------------------------------------------------------------------------
# Game serializers (list vs detail)
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestGameSerializers:
    def test_list_returns_lightweight_payload(self, api_client, game_elden_ring, platform_ps5):
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        response = api_client.get("/v1/games/")
        assert response.status_code == 200
        result = response.json()["results"][0]
        # Champs allégés présents
        assert "platforms" in result
        assert "category" in result
        assert "first_release_year" in result
        # Champs detail PAS dans la list
        assert "companies" not in result
        assert "releases" not in result
        assert "age_ratings" not in result
        assert "parent_game" not in result

    def test_detail_returns_full_payload(
        self,
        api_client,
        game_elden_ring,
        company_fromsoftware,
        company_bandai,
        platform_ps5,
        age_rating_pegi_18,
        descriptor_pegi_violence,
    ):
        GameCompany.objects.create(
            game=game_elden_ring,
            company=company_fromsoftware,
            role=GameCompany.Role.DEVELOPER,
        )
        GameCompany.objects.create(
            game=game_elden_ring,
            company=company_bandai,
            role=GameCompany.Role.PUBLISHER,
        )
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        rating = GameAgeRating.objects.create(game=game_elden_ring, age_rating=age_rating_pegi_18)
        rating.descriptors.add(descriptor_pegi_violence)

        response = api_client.get("/v1/games/elden-ring/")
        assert response.status_code == 200
        body = response.json()
        roles = {(c["role"], c["company"]["slug"]) for c in body["companies"]}
        assert ("DEVELOPER", "fromsoftware") in roles
        assert ("PUBLISHER", "bandai-namco") in roles
        assert body["releases"][0]["platform"]["slug"] == "playstation-5"
        rating_body = body["age_ratings"][0]
        # `organization` est désormais un objet nested {id, code, name, slug}
        # (FK RatingOrganization au lieu de l'ancien CharField string).
        assert rating_body["age_rating"]["organization"]["code"] == "PEGI"
        assert rating_body["age_rating"]["code"] == "18"
        assert rating_body["descriptors"][0]["code"] == "violence"
        assert body["parent_game"] is None
        assert body["children"] == []

    def test_detail_exposes_parent_game_and_children(
        self, api_client, game_elden_ring, game_shadow_of_erdtree
    ):
        # Detail du DLC référence le main game
        response = api_client.get(f"/v1/games/{game_shadow_of_erdtree.slug}/")
        assert response.status_code == 200
        body = response.json()
        assert body["parent_game"]["slug"] == "elden-ring"
        assert body["category"] == "DLC"

        # Detail du main game expose les enfants
        response = api_client.get("/v1/games/elden-ring/")
        children_slugs = [c["slug"] for c in response.json()["children"]]
        assert game_shadow_of_erdtree.slug in children_slugs


# ---------------------------------------------------------------------------
# Filtres
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestGameFilters:
    def test_filter_by_platform(self, api_client, game_elden_ring, game_witcher_3, platform_ps5):
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        # Witcher 3 sans release PS5
        response = api_client.get(f"/v1/games/?platform={platform_ps5.id}")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert slugs == ["elden-ring"]

    def test_filter_by_company(
        self, api_client, game_elden_ring, game_witcher_3, company_fromsoftware
    ):
        GameCompany.objects.create(
            game=game_elden_ring,
            company=company_fromsoftware,
            role=GameCompany.Role.DEVELOPER,
        )
        response = api_client.get(f"/v1/games/?company={company_fromsoftware.id}")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert slugs == ["elden-ring"]

    def test_filter_by_year(self, api_client, game_elden_ring, game_witcher_3):
        # game_witcher_3 fixture n'a pas first_release_year → seul Elden Ring matche.
        # Année exacte = fenêtre [year_min=year_max] depuis le retrait du `?year=`.
        response = api_client.get("/v1/games/?year_min=2022&year_max=2022")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert slugs == ["elden-ring"]

    def test_filter_by_category(self, api_client, game_elden_ring, game_shadow_of_erdtree):
        # La liste exclut par défaut les non-MAIN_GAME orphelins (sans playlist) :
        # on rattache une playlist au DLC pour le rendre visible.
        creator = Creator.objects.create(name="Test Creator", channel_url="https://yt/test")
        Playlist.objects.create(name="Erdtree run", creator=creator, game=game_shadow_of_erdtree)

        response = api_client.get("/v1/games/?category=DLC")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert slugs == [game_shadow_of_erdtree.slug]

    def test_orphan_dlc_excluded_from_list(
        self, api_client, game_elden_ring, game_shadow_of_erdtree
    ):
        # Le DLC sans playlist ne doit pas apparaître dans la liste home/explorer,
        # mais reste accessible directement via /v1/games/{slug}/.
        response = api_client.get("/v1/games/")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert "elden-ring" in slugs
        assert "shadow-of-the-erdtree" not in slugs

        detail = api_client.get(f"/v1/games/{game_shadow_of_erdtree.slug}/")
        assert detail.status_code == 200

    def test_filter_by_country_specific(
        self, api_client, game_elden_ring, game_witcher_3, platform_ps5, country_pl
    ):
        # Witcher 3 sort uniquement en Pologne ; Elden Ring n'a pas de release → vide
        release = GameRelease.objects.create(game=game_witcher_3, platform=platform_ps5)
        release.countries.add(country_pl)
        response = api_client.get("/v1/games/?country=PL")
        assert response.status_code == 200
        slugs = {g["slug"] for g in response.json()["results"]}
        assert "the-witcher-3" in slugs
        assert "elden-ring" not in slugs

    def test_filter_by_country_includes_worldwide(
        self, api_client, game_elden_ring, game_witcher_3, platform_ps5, country_pl
    ):
        # Elden Ring sort mondial → doit matcher ?country=PL aussi
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5, is_worldwide=True)
        response = api_client.get("/v1/games/?country=PL")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert "elden-ring" in slugs

    def test_filter_by_macro_region(
        self, api_client, game_elden_ring, game_witcher_3, platform_ps5, country_jp
    ):
        # Witcher 3 sort au Japon ; Elden Ring n'a pas de release → absent
        release = GameRelease.objects.create(game=game_witcher_3, platform=platform_ps5)
        release.countries.add(country_jp)
        response = api_client.get("/v1/games/?macro_region=ASIA")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert "the-witcher-3" in slugs
        assert "elden-ring" not in slugs

    def test_filter_worldwide_only(
        self, api_client, game_elden_ring, game_witcher_3, platform_ps5, country_pl
    ):
        # Elden Ring mondial, Witcher 3 spécifique PL
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5, is_worldwide=True)
        polish = GameRelease.objects.create(game=game_witcher_3, platform=platform_ps5)
        polish.countries.add(country_pl)
        response = api_client.get("/v1/games/?worldwide=true")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert "elden-ring" in slugs
        assert "the-witcher-3" not in slugs

    def test_combining_platform_and_year(
        self, api_client, game_elden_ring, platform_ps5, platform_pc
    ):
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        # Autre jeu sur PS5 mais 2020
        other = Game.objects.create(name="Other 2020", first_release_year=2020)
        GameRelease.objects.create(game=other, platform=platform_ps5)
        response = api_client.get(
            f"/v1/games/?platform={platform_ps5.id}&year_min=2022&year_max=2022"
        )
        slugs = [g["slug"] for g in response.json()["results"]]
        assert slugs == ["elden-ring"]

    def test_filter_by_year_range_min_only(self, api_client, game_elden_ring):
        # Elden Ring (2022) matche, et on crée un older (2010) qui ne matche pas
        Game.objects.create(name="Older Game", first_release_year=2010)
        response = api_client.get("/v1/games/?year_min=2020")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert slugs == {"elden-ring"}

    def test_filter_by_year_range_max_only(self, api_client, game_elden_ring):
        Game.objects.create(name="Older Game", first_release_year=2010)
        response = api_client.get("/v1/games/?year_max=2015")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert slugs == {"older-game"}

    def test_filter_by_year_range_inclusive_both_bounds(
        self, api_client, game_elden_ring, game_witcher_3
    ):
        # 3 jeux : 2010, 2022, 2024 → fenêtre [2020, 2023] doit ne garder que 2022
        Game.objects.create(name="Older Game", first_release_year=2010)
        Game.objects.create(name="Future Game", first_release_year=2024)
        response = api_client.get("/v1/games/?year_min=2020&year_max=2023")
        slugs = {g["slug"] for g in response.json()["results"]}
        assert slugs == {"elden-ring"}

    def test_filter_by_country_direct_call_is_distinct(
        self, game_witcher_3, platform_ps5, platform_pc, country_pl
    ):
        # Appel direct du filtre (hors GameViewSet.filter_queryset qui ajoute
        # déjà distinct) : un jeu avec 2 releases ciblant PL doit remonter UNE
        # seule fois. Sans .distinct() dans filter_by_country, la double jointure
        # releases→countries dédoublerait la ligne.
        from catalogs.filters import GameFilter

        for platform in (platform_ps5, platform_pc):
            release = GameRelease.objects.create(game=game_witcher_3, platform=platform)
            release.countries.add(country_pl)

        f = GameFilter()
        qs = f.filter_by_country(Game.objects.all(), "country", [country_pl])
        assert list(qs.values_list("pk", flat=True)).count(game_witcher_3.pk) == 1

    def test_filter_by_macro_region_direct_call_is_distinct(
        self, game_witcher_3, platform_ps5, platform_pc, country_pl, country_de
    ):
        # Idem pour la macro-région : 2 releases sur 2 pays d'EUROPE → 1 ligne.
        from catalogs.filters import GameFilter

        r1 = GameRelease.objects.create(game=game_witcher_3, platform=platform_ps5)
        r1.countries.add(country_pl)
        r2 = GameRelease.objects.create(game=game_witcher_3, platform=platform_pc)
        r2.countries.add(country_de)

        f = GameFilter()
        qs = f.filter_by_macro_region(Game.objects.all(), "macro_region", "EUROPE")
        assert list(qs.values_list("pk", flat=True)).count(game_witcher_3.pk) == 1


# ---------------------------------------------------------------------------
# Endpoint /v1/games/year-range/ — bornes globales pour le slider browse
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestGameYearRangeEndpoint:
    def test_returns_min_and_max_from_catalog(self, api_client, game_elden_ring):
        # game_elden_ring → 2022. On ajoute un older et un newer pour valider
        # le min/max global (n'est pas affecté par le filtrage de la liste).
        Game.objects.create(name="Old Game", first_release_year=2010)
        Game.objects.create(name="New Game", first_release_year=2026)
        response = api_client.get("/v1/games/year-range/")
        assert response.status_code == 200
        body = response.json()
        assert body == {"min": 2010, "max": 2026}

    def test_returns_null_when_catalog_empty_of_years(self, api_client):
        # Pas de jeu avec first_release_year → bornes nulles (le client doit
        # alors masquer le slider).
        Game.objects.create(name="Sans année")
        response = api_client.get("/v1/games/year-range/")
        assert response.json() == {"min": None, "max": None}

    def test_cache_control_is_long(self, api_client, game_elden_ring):
        response = api_client.get("/v1/games/year-range/")
        assert "max-age=3600" in response["Cache-Control"]

    def test_ignores_filters_in_query(self, api_client, game_elden_ring):
        # Les bornes ne doivent pas être affectées par un filtre genre/platform
        # (elles décrivent le catalogue complet).
        Game.objects.create(name="Old Game", first_release_year=2010)
        response = api_client.get("/v1/games/year-range/?genre=999")
        assert response.status_code == 200
        body = response.json()
        assert body["min"] == 2010
        assert body["max"] == 2022


# ---------------------------------------------------------------------------
# /v1/companies/ search — autocomplete browse studio/éditeur
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestCompanySearch:
    def test_search_matches_substring_case_insensitive(self, api_client, company_fromsoftware):
        Company.objects.create(name="CD Projekt Red")
        response = api_client.get("/v1/companies/?search=from")
        assert response.status_code == 200
        slugs = {c["slug"] for c in response.json()["results"]}
        assert slugs == {company_fromsoftware.slug}

    def test_search_empty_returns_all(self, api_client, company_fromsoftware):
        Company.objects.create(name="CD Projekt Red")
        response = api_client.get("/v1/companies/")
        slugs = {c["slug"] for c in response.json()["results"]}
        assert "fromsoftware" in slugs
        assert "cd-projekt-red" in slugs


# ---------------------------------------------------------------------------
# ETag : invalidation lorsqu'une relation imbriquée change
# ---------------------------------------------------------------------------


@pytest.mark.django_db
def test_etag_invalidates_when_company_link_changes(
    api_client, game_elden_ring, company_fromsoftware
):
    response_a = api_client.get("/v1/games/elden-ring/")
    etag_a = response_a["ETag"]
    assert response_a.status_code == 200

    # 304 si rien ne change
    response_b = api_client.get("/v1/games/elden-ring/", HTTP_IF_NONE_MATCH=etag_a)
    assert response_b.status_code == 304

    # Ajout d'un GameCompany → ETag change
    GameCompany.objects.create(
        game=game_elden_ring,
        company=company_fromsoftware,
        role=GameCompany.Role.DEVELOPER,
    )
    response_c = api_client.get("/v1/games/elden-ring/", HTTP_IF_NONE_MATCH=etag_a)
    assert response_c.status_code == 200
    assert response_c["ETag"] != etag_a


# ---------------------------------------------------------------------------
# Edition + barcode + covers + endpoint by-barcode
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestEditionAndBarcode:
    def test_edition_default_empty_string(self, game_elden_ring, platform_ps5):
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        assert release.edition == ""

    def test_same_geography_different_edition_allowed(self, game_elden_ring, platform_ps5):
        # Standard mondial
        GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, edition="", is_worldwide=True
        )
        # Collector mondial → autorisé car edition différente
        GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, edition="Collector", is_worldwide=True
        )
        assert game_elden_ring.releases.count() == 2

    def test_unique_together_includes_edition(self, game_elden_ring, platform_ps5):
        GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, edition="Deluxe", is_worldwide=True
        )
        with pytest.raises(IntegrityError):
            GameRelease.objects.create(
                game=game_elden_ring, platform=platform_ps5, edition="Deluxe", is_worldwide=True
            )

    def test_barcode_unique_when_set(self, game_elden_ring, platform_ps5, platform_pc):
        GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, barcode="3391892015676"
        )
        with pytest.raises(IntegrityError):
            GameRelease.objects.create(
                game=game_elden_ring, platform=platform_pc, barcode="3391892015676"
            )

    def test_multiple_releases_with_null_barcode_allowed(
        self, game_elden_ring, platform_ps5, platform_pc
    ):
        # Deux releases sans barcode (digital releases) → pas de conflit UNIQUE
        # car NULL multiples sont autorisés en MariaDB.
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        GameRelease.objects.create(game=game_elden_ring, platform=platform_pc)
        assert game_elden_ring.releases.count() == 2


@pytest.mark.django_db
class TestByBarcodeEndpoint:
    def test_returns_release_and_game(
        self, api_client, game_elden_ring, platform_ps5, country_de, settings
    ):
        release = GameRelease.objects.create(
            game=game_elden_ring,
            platform=platform_ps5,
            barcode="3391892015676",
        )
        release.countries.add(country_de)
        settings.ASSETS_PROCESSING_MODE = "async"
        ReleaseAsset.objects.create(
            release=release, type=ReleaseAsset.Type.COVER_FRONT, image="covers/elden-ring.webp"
        )
        response = api_client.get("/v1/releases/by-barcode/3391892015676/")
        assert response.status_code == 200
        body = response.json()
        assert body["id"] == release.id
        assert body["barcode"] == "3391892015676"
        assert body["platform"]["slug"] == "playstation-5"
        assert body["countries"] == ["DE"]
        assert body["is_worldwide"] is False
        assert body["covers"][0]["image"] == "http://testserver/media/covers/elden-ring.webp"
        assert body["game"] == {
            "id": game_elden_ring.id,
            "name": "Elden Ring",
            "slug": "elden-ring",
            "category": "MAIN_GAME",
            "first_release_year": 2022,
        }

    def test_404_on_unknown_barcode(self, api_client):
        response = api_client.get("/v1/releases/by-barcode/0000000000000/")
        assert response.status_code == 404
        assert isinstance(response.json()["detail"], str)

    def test_cache_control_header(self, api_client, game_elden_ring, platform_ps5):
        GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, barcode="1111111111111"
        )
        response = api_client.get("/v1/releases/by-barcode/1111111111111/")
        assert "Cache-Control" in response
        assert "max-age=60" in response["Cache-Control"]


@pytest.mark.django_db
def test_release_covers_exposed_on_game_detail(api_client, game_elden_ring, platform_ps5):
    GameRelease.objects.create(
        game=game_elden_ring, platform=platform_ps5, is_worldwide=True, barcode="9999999999999"
    )
    response = api_client.get("/v1/games/elden-ring/")
    assert response.status_code == 200
    release_body = response.json()["releases"][0]
    # Champs nouvellement exposés
    assert "edition" in release_body
    assert "is_worldwide" in release_body
    assert "countries" in release_body
    assert release_body["barcode"] == "9999999999999"
    assert release_body["covers"] == []  # Pas de cover créée dans ce test


# ---------------------------------------------------------------------------
# RegionGroup : matching_group sur les releases
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestRegionGroup:
    def test_seeded_groups_exist(self):
        # La migration 0009 pré-seed eu, dach, benelux, nordic, iberia, na, anz, ...
        slugs = set(RegionGroup.objects.values_list("slug", flat=True))
        assert {"eu", "dach", "benelux", "nordic", "na", "anz"} <= slugs

    def test_dach_group_countries_hash(self):
        dach = RegionGroup.objects.get(slug="dach")
        assert dach.countries_hash == "AT-CH-DE"

    def test_release_with_dach_countries_matches_dach_group(
        self, api_client, game_elden_ring, platform_ps5, country_de, country_at, country_ch
    ):
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_de, country_at, country_ch)

        response = api_client.get("/v1/games/elden-ring/")
        body = response.json()["releases"][0]
        assert body["matching_group"] is not None
        assert body["matching_group"]["slug"] == "dach"

    def test_release_with_arbitrary_countries_does_not_match(
        self, api_client, game_elden_ring, platform_ps5, country_pl, country_de
    ):
        # PL+DE n'est pas un groupe pré-seedé → pas de matching_group
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_pl, country_de)

        response = api_client.get("/v1/games/elden-ring/")
        body = response.json()["releases"][0]
        assert body["matching_group"] is None

    def test_worldwide_release_has_no_matching_group(
        self, api_client, game_elden_ring, platform_ps5
    ):
        GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5, is_worldwide=True)
        response = api_client.get("/v1/games/elden-ring/")
        body = response.json()["releases"][0]
        assert body["matching_group"] is None

    def test_multiple_distinct_groups_resolved_in_one_region_group_query(
        self,
        api_client,
        game_elden_ring,
        platform_ps5,
        platform_pc,
        country_de,
        country_at,
        country_ch,
    ):
        """L11 : 2 releases matchant 2 RegionGroups DIFFÉRENTS (dach, benelux)
        ne doivent générer qu'UNE seule query de fetch RegionGroup (préchargée
        par get_serializer_context), pas une par group_pk."""
        from catalogs.models import Country
        from django.db import connection
        from django.test.utils import CaptureQueriesContext

        dach = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        dach.countries.add(country_de, country_at, country_ch)
        # Benelux (BE/NL/LU) — Country rows seedés par migration 0017.
        benelux = GameRelease.objects.create(game=game_elden_ring, platform=platform_pc)
        benelux.countries.add(*Country.objects.filter(code__in=["BE", "NL", "LU"]))

        with CaptureQueriesContext(connection) as ctx:
            response = api_client.get("/v1/games/elden-ring/")
        assert response.status_code == 200
        groups = {r["matching_group"]["slug"] for r in response.json()["releases"]}
        assert groups == {"dach", "benelux"}

        # Une seule query qui SELECT la table regiongroup pour le fetch préchargé
        # (le `get_region_groups_by_hash` lit aussi regiongroup mais via
        # values_list pk/hash — on borne l'ensemble pour détecter un N+1).
        region_group_fetches = [
            q for q in ctx.captured_queries if "catalogs_regiongroup" in q["sql"].lower()
        ]
        assert len(region_group_fetches) <= 2, (
            "N+1 sur RegionGroup au retrieve : "
            f"{len(region_group_fetches)} queries regiongroup.\n"
            + "\n".join(q["sql"][:120] for q in region_group_fetches)
        )


@pytest.mark.django_db
class TestRegionGroupEndpoint:
    def test_list_region_groups(self, api_client):
        response = api_client.get("/v1/region-groups/")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert "eu" in slugs
        assert "dach" in slugs

    def test_retrieve_region_group_includes_countries(self, api_client):
        response = api_client.get("/v1/region-groups/dach/")
        assert response.status_code == 200
        body = response.json()
        assert body["slug"] == "dach"
        assert set(body["countries"]) == {"DE", "AT", "CH"}


# ---------------------------------------------------------------------------
# countries_hash — transitions is_worldwide et m2m remove/clear
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestCountriesHashTransitions:
    """Transitions non couvertes par test_dach_release_hash_is_canonical.

    Vérifie que le signal _gamerelease_pre_save_hash et _gamerelease_m2m_hash
    maintiennent countries_hash cohérent dans tous les sens de basculement.
    """

    def test_is_worldwide_true_to_false_recalculates_hash_from_countries(
        self, game_elden_ring, platform_ps5, country_de, country_at
    ):
        # Création mondiale (WW), puis on retire is_worldwide et on a des countries.
        release = GameRelease.objects.create(
            game=game_elden_ring, platform=platform_ps5, is_worldwide=True
        )
        assert release.countries_hash == "WW"
        # On ajoute les countries AVANT de passer is_worldwide=False pour éviter
        # la contrainte clean() « non-mondial doit avoir des pays ».
        release.countries.add(country_de, country_at)
        release.is_worldwide = False
        release.save(update_fields=["is_worldwide", "countries_hash"])
        release.refresh_from_db()
        # Le signal pre_save recalcule depuis les countries actuelles.
        assert release.countries_hash == "AT-DE"

    def test_is_worldwide_false_to_true_overwrites_hash_to_ww(
        self, game_elden_ring, platform_ps5, country_de
    ):
        # Release spécifique à DE, puis on passe en worldwide → hash doit devenir WW.
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_de)
        release.refresh_from_db()
        assert release.countries_hash == "DE"
        # Passage en worldwide : les countries en base restent (éventuellement), mais
        # le hash DOIT être WW.
        release.is_worldwide = True
        release.save(update_fields=["is_worldwide", "countries_hash"])
        release.refresh_from_db()
        assert release.countries_hash == "WW"

    def test_remove_country_recalculates_hash(
        self, game_elden_ring, platform_ps5, country_de, country_at, country_ch
    ):
        # DACH = AT-CH-DE ; on retire CH → hash devient AT-DE.
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_de, country_at, country_ch)
        release.refresh_from_db()
        assert release.countries_hash == "AT-CH-DE"

        release.countries.remove(country_ch)
        release.refresh_from_db()
        assert release.countries_hash == "AT-DE"

    def test_clear_countries_sets_hash_to_empty(
        self, game_elden_ring, platform_ps5, country_de, country_pl
    ):
        # clear() → plus aucun pays → hash vide.
        release = GameRelease.objects.create(game=game_elden_ring, platform=platform_ps5)
        release.countries.add(country_de, country_pl)
        release.refresh_from_db()
        assert release.countries_hash == "DE-PL"

        release.countries.clear()
        release.refresh_from_db()
        assert release.countries_hash == ""

    def test_region_group_remove_country_updates_hash_and_cache(
        self, country_de, country_at, country_ch
    ):
        # On crée un RegionGroup DACH-like puis on retire un pays : le signal
        # _region_group_m2m_hash doit recalculer le hash ET invalider le cache.
        group = RegionGroup.objects.create(slug="dach-test", name="DACH Test")
        group.countries.add(country_de, country_at, country_ch)
        assert group.countries_hash == "AT-CH-DE"

        group.countries.remove(country_ch)
        group.refresh_from_db()
        assert group.countries_hash == "AT-DE"
        # Le cache région doit avoir été invalidé : get_region_groups_by_hash()
        # relit la DB et voit le nouveau hash.
        from catalogs.cache import get_region_groups_by_hash

        by_hash = get_region_groups_by_hash()
        assert group.pk == by_hash.get("AT-DE") or "AT-CH-DE" not in by_hash

    def test_region_group_clear_countries_updates_hash_and_cache(self, country_de, country_pl):
        # clear() sur RegionGroup.countries → hash vide + cache invalidé.
        group = RegionGroup.objects.create(slug="eu-test", name="EU Test")
        group.countries.add(country_de, country_pl)
        assert group.countries_hash == "DE-PL"

        group.countries.clear()
        group.refresh_from_db()
        assert group.countries_hash == ""
        # Après clear, ce hash ne doit plus pointer vers ce groupe.
        from catalogs.cache import get_region_groups_by_hash

        by_hash = get_region_groups_by_hash()
        # Le cache a été purgé : le hash "DE-PL" n'est plus associé à ce groupe.
        assert by_hash.get("DE-PL") != group.pk or "DE-PL" not in by_hash


# ---------------------------------------------------------------------------
# by-barcode : jeu non publié invisible
# ---------------------------------------------------------------------------


@pytest.mark.django_db
class TestByBarcodeUnpublishedVisibility:
    """Un jeu dépublié (published_at=None) ne doit pas être résoluble par
    scan de code-barre — indistinguable d'un barcode inconnu."""

    def test_unpublished_game_release_returns_404_on_barcode_scan(self, api_client, platform_ps5):
        draft_game = Game.objects.create(name="Draft Barcode Game", published_at=None)
        GameRelease.objects.create(
            game=draft_game,
            platform=platform_ps5,
            barcode="9999999000001",
            is_worldwide=True,
        )
        response = api_client.get("/v1/releases/by-barcode/9999999000001/")
        assert response.status_code == 404
        # Le corps doit être identique à celui d'un barcode inexistant.
        unknown_response = api_client.get("/v1/releases/by-barcode/0000000000000/")
        assert response.json() == unknown_response.json()


@pytest.mark.django_db
class TestPublishedVisibility:
    """Workflow draft→published : un jeu dépublié (`published_at=None`) doit
    disparaître de l'API publique (liste + détail), pendant que les jeux publiés
    (défaut) restent visibles."""

    def test_unpublished_game_hidden_from_list(self, api_client):
        Game.objects.create(name="Live Game")  # published_at défaut = now
        Game.objects.create(name="Draft Game", published_at=None)
        response = api_client.get("/v1/games/")
        names = {g["name"] for g in response.json()["results"]}
        assert "Live Game" in names
        assert "Draft Game" not in names

    def test_unpublished_game_detail_returns_404(self, api_client):
        draft = Game.objects.create(name="Draft Game", published_at=None)
        assert api_client.get(f"/v1/games/{draft.slug}/").status_code == 404

    def test_published_game_detail_ok(self, api_client):
        live = Game.objects.create(name="Live Game")
        assert api_client.get(f"/v1/games/{live.slug}/").status_code == 200
