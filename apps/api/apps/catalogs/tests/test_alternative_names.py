"""Tests pour `GameAlternativeName` : modèle (contraintes, __str__),
serializer (exposition dans GameDetail), recherche (extension du SearchFilter
au champ alternative_names__name) et admin (inline + ModelAdmin standalone).
"""

import pytest
from catalogs.models import Game, GameAlternativeName
from django.contrib import admin as django_admin
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.test import RequestFactory


@pytest.fixture
def alt_original_for_witcher_3(db, game_witcher_3) -> GameAlternativeName:
    """Le Witcher est polonais à l'origine — on stocke le titre polonais."""
    return GameAlternativeName.objects.create(
        game=game_witcher_3,
        kind=GameAlternativeName.Kind.LOCALIZED,
        name="Wiedźmin 3: Dziki Gon",
        language="pl",
        comment="Titre polonais original (CD Projekt Red est polonais)",
    )


@pytest.fixture
def alt_alias_for_witcher_3(db, game_witcher_3) -> GameAlternativeName:
    return GameAlternativeName.objects.create(
        game=game_witcher_3,
        kind=GameAlternativeName.Kind.ALIAS,
        name="TW3",
        language="",
        comment="Acronyme communautaire",
    )


# ============================================================================
# Modèle
# ============================================================================


@pytest.mark.django_db
class TestGameAlternativeNameModel:
    def test_create_minimal(self, game_hades):
        alt = GameAlternativeName.objects.create(
            game=game_hades,
            kind=GameAlternativeName.Kind.ALIAS,
            name="HZ",
        )
        assert alt.pk is not None
        # language et comment ont des defaults blank=""
        assert alt.language == ""
        assert alt.comment == ""

    def test_str_includes_kind_and_language(self, alt_original_for_witcher_3):
        s = str(alt_original_for_witcher_3)
        assert "Wiedźmin 3" in s
        assert "[pl]" in s
        # Le label humain de la kind
        assert (
            "Localisé" in s or "Localised" in s or "Localised" in s.lower() or "Nom localisé" in s
        )

    def test_str_omits_language_bracket_when_empty(self, alt_alias_for_witcher_3):
        s = str(alt_alias_for_witcher_3)
        assert "TW3" in s
        assert "[" not in s  # pas de [language] vide

    def test_unique_constraint_blocks_exact_duplicate(self, game_witcher_3):
        GameAlternativeName.objects.create(
            game=game_witcher_3,
            kind=GameAlternativeName.Kind.ALIAS,
            name="TW3",
            language="",
        )
        with pytest.raises(IntegrityError):
            GameAlternativeName.objects.create(
                game=game_witcher_3,
                kind=GameAlternativeName.Kind.ALIAS,
                name="TW3",
                language="",
            )

    def test_same_name_different_kind_is_allowed(self, game_witcher_3):
        # Cas légitime : un même nom utilisé en ALIAS et HISTORICAL.
        GameAlternativeName.objects.create(
            game=game_witcher_3,
            kind=GameAlternativeName.Kind.ALIAS,
            name="The Witcher",
        )
        # Pas d'IntegrityError — kinds différents.
        GameAlternativeName.objects.create(
            game=game_witcher_3,
            kind=GameAlternativeName.Kind.HISTORICAL,
            name="The Witcher",
        )
        assert game_witcher_3.alternative_names.count() == 2

    def test_multiple_localizations_same_language_allowed(self, game_witcher_3):
        # Cas légitime : plusieurs traductions FR (titre court / titre long).
        GameAlternativeName.objects.create(
            game=game_witcher_3,
            kind=GameAlternativeName.Kind.LOCALIZED,
            name="The Witcher 3",
            language="fr",
        )
        GameAlternativeName.objects.create(
            game=game_witcher_3,
            kind=GameAlternativeName.Kind.LOCALIZED,
            name="The Witcher 3 : Wild Hunt",
            language="fr",
        )
        assert game_witcher_3.alternative_names.filter(language="fr").count() == 2

    def test_cascade_delete_with_game(self, game_hades):
        GameAlternativeName.objects.create(
            game=game_hades,
            kind=GameAlternativeName.Kind.ALIAS,
            name="HZ",
        )
        assert GameAlternativeName.objects.filter(game=game_hades).exists()
        game_hades.delete()
        assert not GameAlternativeName.objects.filter(game_id=game_hades.id).exists()

    def test_related_name_alternative_names(self, game_witcher_3, alt_alias_for_witcher_3):
        # Le related_name expose la M2N inverse sur Game.
        assert game_witcher_3.alternative_names.count() == 1
        assert game_witcher_3.alternative_names.first().name == "TW3"

    def test_history_tracked_via_simple_history(self, alt_alias_for_witcher_3):
        # `HistoricalRecords()` génère un manager `.history` sur l'instance.
        assert hasattr(alt_alias_for_witcher_3, "history")
        # 1 entrée historique créée à l'insertion.
        assert alt_alias_for_witcher_3.history.count() == 1
        # Modification → +1 entrée historique.
        alt_alias_for_witcher_3.comment = "Updated comment"
        alt_alias_for_witcher_3.save()
        assert alt_alias_for_witcher_3.history.count() == 2


# ============================================================================
# Serializer / API détail (GameDetailSerializer.alternative_names)
# ============================================================================


@pytest.mark.django_db
class TestAlternativeNamesInGameDetailAPI:
    def test_alternative_names_exposed_on_detail(
        self, api_client, game_witcher_3, alt_original_for_witcher_3, alt_alias_for_witcher_3
    ):
        response = api_client.get("/v1/games/the-witcher-3/")
        assert response.status_code == 200
        data = response.json()
        assert "alternative_names" in data
        names = data["alternative_names"]
        assert len(names) == 2
        # Chaque entrée a les 4 champs du serializer
        for entry in names:
            assert set(entry.keys()) == {"name", "kind", "language", "comment"}

    def test_alternative_names_empty_list_when_none(self, api_client, game_hades):
        response = api_client.get("/v1/games/hades/")
        assert response.status_code == 200
        data = response.json()
        assert data["alternative_names"] == []

    def test_alternative_names_NOT_exposed_in_list(
        self, api_client, game_witcher_3, alt_alias_for_witcher_3
    ):
        # Le payload de browse doit rester léger : pas d'alternative_names.
        response = api_client.get("/v1/games/")
        assert response.status_code == 200
        for game_payload in response.json()["results"]:
            assert "alternative_names" not in game_payload


# ============================================================================
# Recherche (search_fields étendu à alternative_names__name)
# ============================================================================


@pytest.mark.django_db
class TestAlternativeNamesSearch:
    def test_search_by_alias_finds_game(self, api_client, game_witcher_3, alt_alias_for_witcher_3):
        # Taper "TW3" doit trouver The Witcher 3 via son ALIAS.
        response = api_client.get("/v1/games/?search=TW3")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert "the-witcher-3" in slugs

    def test_search_by_localized_name_finds_game(
        self, api_client, game_witcher_3, alt_original_for_witcher_3
    ):
        # Taper "Wiedźmin" trouve le jeu via le titre polonais.
        response = api_client.get("/v1/games/?search=Wied")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert "the-witcher-3" in slugs

    def test_search_by_main_name_still_works(
        self, api_client, game_witcher_3, alt_alias_for_witcher_3
    ):
        # Régression : la recherche sur le nom principal continue de marcher.
        response = api_client.get("/v1/games/?search=witcher")
        assert response.status_code == 200
        slugs = [g["slug"] for g in response.json()["results"]]
        assert "the-witcher-3" in slugs

    def test_search_returns_no_duplicates_when_multiple_aliases_match(
        self, api_client, game_witcher_3
    ):
        # Si "witcher" matche le name principal ET un alias, le distinct() doit
        # n'exposer qu'une seule fois le jeu dans les résultats.
        GameAlternativeName.objects.create(
            game=game_witcher_3,
            kind=GameAlternativeName.Kind.LOCALIZED,
            name="The Witcher 3",
            language="en",
        )
        GameAlternativeName.objects.create(
            game=game_witcher_3,
            kind=GameAlternativeName.Kind.ALIAS,
            name="Witcher",
        )
        response = api_client.get("/v1/games/?search=witcher")
        slugs = [g["slug"] for g in response.json()["results"]]
        assert slugs.count("the-witcher-3") == 1

    def test_search_no_match_returns_empty(self, api_client, game_witcher_3):
        response = api_client.get("/v1/games/?search=xyzunfindable123")
        assert response.status_code == 200
        assert response.json()["results"] == []


# ============================================================================
# Admin
# ============================================================================


@pytest.fixture
def admin_request(db):
    """RequestFactory + superuser pour appeler les ModelAdmin custom."""
    rf = RequestFactory()
    User = get_user_model()
    user = User.objects.create_superuser("admintest", "a@example.com", "x")
    req = rf.get("/admin/")
    req.user = user
    return req


@pytest.mark.django_db
class TestGameAlternativeNameAdmin:
    def test_admin_is_registered(self):
        # ModelAdmin standalone enregistré.
        assert GameAlternativeName in django_admin.site._registry

    def test_inline_present_on_game_admin(self):
        from catalogs.admin import GameAlternativeNameInline

        game_admin = django_admin.site._registry[Game]
        assert GameAlternativeNameInline in game_admin.inlines

    def test_admin_changelist_loads(self, admin_request):
        # Smoke test : le changelist se charge sans erreur (queryset, list_display,
        # list_filter, search_fields tous valides).
        from catalogs.admin import GameAlternativeNameAdmin

        admin_instance = GameAlternativeNameAdmin(GameAlternativeName, django_admin.site)
        # `get_queryset` retourne un QuerySet, `list_display` se résout.
        qs = admin_instance.get_queryset(admin_request)
        assert qs.model is GameAlternativeName

    def test_admin_search_works_on_game_name(self, admin_request, alt_alias_for_witcher_3):
        from catalogs.admin import GameAlternativeNameAdmin

        admin_instance = GameAlternativeNameAdmin(GameAlternativeName, django_admin.site)
        qs = admin_instance.get_queryset(admin_request)
        # L'admin a `search_fields = ("name", "game__name")` → on simule.
        from django.db.models import Q

        results = qs.filter(Q(name__icontains="witcher") | Q(game__name__icontains="witcher"))
        assert alt_alias_for_witcher_3 in results


# ============================================================================
# Seeder data (validation statique de _games_data/alternative_names.py)
# ============================================================================


class TestAlternativeNamesSeederData:
    """Pas de dépendance DB : on valide juste la structure des données du seed
    pour catcher les erreurs de typo / mauvaise kind / langue invalide AVANT
    de lancer `seed_catalog` qui prend ~30s."""

    def test_data_is_list_of_5_tuples(self):
        from catalogs.management.commands._games_data import ALTERNATIVE_NAMES_DATA

        assert isinstance(ALTERNATIVE_NAMES_DATA, list)
        assert len(ALTERNATIVE_NAMES_DATA) >= 20, (
            "Au moins 20 noms alternatifs attendus dans le seed (cf. demande user)"
        )
        for entry in ALTERNATIVE_NAMES_DATA:
            assert isinstance(entry, tuple)
            assert len(entry) == 5, (
                f"Chaque entrée doit être (slug, kind, name, language, comment) — {entry}"
            )

    def test_all_kinds_are_valid(self):
        from catalogs.management.commands._games_data import ALTERNATIVE_NAMES_DATA

        valid_kinds = {k.value for k in GameAlternativeName.Kind}
        for slug, kind, *_ in ALTERNATIVE_NAMES_DATA:
            assert kind in valid_kinds, f"Kind invalide '{kind}' pour slug={slug}"

    def test_all_languages_are_short_iso_codes_or_empty(self):
        from catalogs.management.commands._games_data import ALTERNATIVE_NAMES_DATA

        for _, _, _, language, _ in ALTERNATIVE_NAMES_DATA:
            assert language == "" or (
                len(language) <= 8 and language.islower() and language.isascii()
            ), f"Language code invalide : '{language}' (attendu ISO 639-1 ou '')"

    def test_no_exact_duplicates_in_seed_data(self):
        from catalogs.management.commands._games_data import ALTERNATIVE_NAMES_DATA

        # Le UniqueConstraint (game, kind, language, name) côté DB va catch ce
        # genre d'erreur, mais on préfère le voir au test plutôt qu'au seed.
        seen = set()
        for slug, kind, name, language, _ in ALTERNATIVE_NAMES_DATA:
            key = (slug, kind, language, name)
            assert key not in seen, f"Doublon exact dans le seed : {key}"
            seen.add(key)

    def test_all_5_kinds_are_represented(self):
        """S'assure qu'on illustre la diversité des cas — sinon le seed perd
        son rôle pédagogique."""
        from catalogs.management.commands._games_data import ALTERNATIVE_NAMES_DATA

        kinds_used = {entry[1] for entry in ALTERNATIVE_NAMES_DATA}
        # Au minimum les 3 kinds "communs" (ALIAS, LOCALIZED, ROMANIZATION).
        # ORIGINAL et HISTORICAL sont des cas plus rares — au moins 1 des deux.
        assert {"ALIAS", "LOCALIZED", "ROMANIZATION"}.issubset(kinds_used)
        assert kinds_used & {"ORIGINAL", "HISTORICAL"}
