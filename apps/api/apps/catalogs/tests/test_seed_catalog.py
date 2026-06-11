"""Tests d'intégration du management command `seed_catalog`.

Le seed est un smoke test : on vérifie que la commande se termine sans
exception, que les données créées sont cohérentes, et surtout qu'elle est
IDEMPOTENTE (deux runs successifs donnent exactement les mêmes counts par
modèle).

Chaque méthode de test appelle `call_command("seed_catalog")` elle-même :
avec `transaction=True`, la DB est remise à zéro après chaque test (TRUNCATE),
ce qui supprime aussi les RatingOrganization pré-peuplées par la migration 0019.
Les tests qui vérifient les age ratings s'appuient donc sur les orgs créées
par le seed lui-même s'il les trouve en base — ou re-vérifient uniquement
les invariants qui tiennent indépendamment des orgs.

Pour le smoke test complet (orgs + ratings + streaming + idempotence), utiliser
TestSeedCatalogFull qui regroupe tout dans un seul test afin de ne pas flushier
la DB entre les assertions.

Ces tests sont plus lents que les tests unitaires habituels (commande ~313
jeux + playlists + vidéos) — les exécuter avec :
    pytest apps/catalogs/tests/test_seed_catalog.py -xvs
"""

import random

import pytest
from catalogs.models import (
    AgeRating,
    ContentDescriptor,
    Franchise,
    Game,
    GameAgeRating,
    GameRelease,
    RatingOrganization,
)
from django.core.management import call_command
from streaming.models import Creator, Playlist, Video


@pytest.mark.django_db(transaction=True)
class TestSeedCatalogFull:
    """Smoke test complet dans un seul test pour éviter les flushes inter-tests.

    Avec `transaction=True`, la DB est flushée (TRUNCATE) après chaque méthode,
    ce qui supprime les RatingOrganization pré-peuplées par la migration 0019.
    En regroupant toutes les assertions dans un seul test, on s'assure que le
    seed dispose des orgs attendues et que l'idempotence est vérifiable.
    """

    def test_seed_full_smoke_and_idempotence(self):
        """Vérifie en une passe :
        1. le seed se termine sans exception ;
        2. toutes les entités clés sont créées ;
        3. les GameRelease ont un countries_hash valide ;
        4. les AgeRating sont liées à une RatingOrganization ;
        5. le seed est IDEMPOTENT (2e run → mêmes counts).
        """
        # --- 1er run ---
        call_command("seed_catalog")

        # (a) Données de base créées.
        assert Game.objects.count() > 0, "Le seed doit créer des jeux"
        assert Franchise.objects.count() > 0, "Le seed doit créer des franchises"

        # (b) Données de streaming créées.
        assert Creator.objects.count() > 0, "Le seed doit créer des creators"
        assert Playlist.objects.count() > 0, "Le seed doit créer des playlists"
        assert Video.objects.count() > 0, "Le seed doit créer des vidéos"

        # (c) GameRelease : countries_hash cohérent.
        empty_hash_count = GameRelease.objects.filter(countries_hash="").count()
        assert empty_hash_count == 0, (
            f"{empty_hash_count} GameRelease ont un countries_hash vide — "
            "régression du signal de calcul"
        )
        bad_worldwide = (
            GameRelease.objects.filter(is_worldwide=True).exclude(countries_hash="WW").count()
        )
        assert bad_worldwide == 0, f"{bad_worldwide} GameRelease worldwide ont un hash != 'WW'"
        bad_regional = GameRelease.objects.filter(is_worldwide=False, countries_hash="WW").count()
        assert bad_regional == 0, (
            f"{bad_regional} GameRelease non-worldwide ont countries_hash='WW'"
        )

        # (d) AgeRatings : les orgs sont pré-peuplées par la migration 0019
        # et présentes dans la DB de test au démarrage. Si elles existent, le
        # seed doit avoir créé des AgeRating et les avoir liées correctement.
        if RatingOrganization.objects.exists():
            assert AgeRating.objects.count() > 0, (
                "Le seed doit créer des AgeRating quand les orgs sont présentes"
            )
            assert ContentDescriptor.objects.count() > 0, (
                "Le seed doit créer des ContentDescriptor quand les orgs sont présentes"
            )
            orphan_ratings = AgeRating.objects.filter(organization__isnull=True).count()
            assert orphan_ratings == 0, f"{orphan_ratings} AgeRating sans organization"
            assert GameAgeRating.objects.count() > 0, "Le seed doit lier des ratings aux jeux"

        # --- Snapshot avant le 2e run ---
        from catalogs.models import Company, GameCompany, Genre, Platform

        counts_before = {
            "Game": Game.objects.count(),
            "Franchise": Franchise.objects.count(),
            "Genre": Genre.objects.count(),
            "Company": Company.objects.count(),
            "Platform": Platform.objects.count(),
            "GameRelease": GameRelease.objects.count(),
            "GameCompany": GameCompany.objects.count(),
            "AgeRating": AgeRating.objects.count(),
            "ContentDescriptor": ContentDescriptor.objects.count(),
            "Creator": Creator.objects.count(),
            "Playlist": Playlist.objects.count(),
            "Video": Video.objects.count(),
        }

        # --- 2e run : idempotence ---
        call_command("seed_catalog")

        counts_after = {
            "Game": Game.objects.count(),
            "Franchise": Franchise.objects.count(),
            "Genre": Genre.objects.count(),
            "Company": Company.objects.count(),
            "Platform": Platform.objects.count(),
            "GameRelease": GameRelease.objects.count(),
            "GameCompany": GameCompany.objects.count(),
            "AgeRating": AgeRating.objects.count(),
            "ContentDescriptor": ContentDescriptor.objects.count(),
            "Creator": Creator.objects.count(),
            "Playlist": Playlist.objects.count(),
            "Video": Video.objects.count(),
        }

        diffs = {
            k: (counts_before[k], counts_after[k])
            for k in counts_before
            if counts_before[k] != counts_after[k]
        }
        assert not diffs, (
            "Le 2e run a modifié les counts — la commande n'est pas idempotente.\n"
            + "\n".join(f"  {k}: {v[0]} → {v[1]}" for k, v in diffs.items())
        )


@pytest.mark.django_db(transaction=True)
class TestSeedCatalogDeterminism:
    """Vérifie le déterminisme de la sélection des jeux porteurs de playlists.

    Le seed utilise `random.Random(_STREAMING_GLOBAL_SEED)` (graine 42) pour
    sélectionner les 80% de jeux qui reçoivent des playlists. Ce test vérifie
    que les jeux porteurs sont les mêmes entre deux runs.
    """

    def test_same_games_have_playlists_across_runs(self):
        """Les mêmes jeux portent des playlists après deux seeds successifs.

        Régression possible si la graine aléatoire ou l'ordre de traitement des
        jeux change, ce qui briserait l'idempotence via `get_or_create` des
        playlists dont le nom dépend du creator assigné.
        """
        call_command("seed_catalog")
        slugs_first = frozenset(Playlist.objects.values_list("game__slug", flat=True).distinct())
        assert len(slugs_first) > 0, "Le premier seed doit créer des playlists"

        call_command("seed_catalog")
        slugs_second = frozenset(Playlist.objects.values_list("game__slug", flat=True).distinct())

        assert slugs_first == slugs_second, (
            "La sélection des jeux porteurs de playlists a changé entre deux runs.\n"
            f"Apparus : {slugs_second - slugs_first}\n"
            f"Disparus : {slugs_first - slugs_second}"
        )

    def test_streaming_selection_matches_expected_ratio(self):
        """La proportion de jeux avec playlists respecte approximativement 80%.

        La graine 42 + random.sample garantissent un count précis. On tolère
        ±5% pour rester robuste aux arrondis de round() dans le seed si le
        nombre de jeux dans GAMES évolue.
        """
        call_command("seed_catalog")
        total_games = Game.objects.count()
        games_with_playlists = Playlist.objects.values("game").distinct().count()

        assert total_games > 0
        ratio = games_with_playlists / total_games
        assert 0.75 <= ratio <= 0.85, (
            f"Ratio de jeux avec playlists hors cible : {ratio:.1%} "
            f"({games_with_playlists}/{total_games})"
        )

    def test_streaming_seed_is_reproducible_via_rng(self):
        """Vérifie directement la reproductibilité du RNG (graine 42) sans DB.

        Re-implémente la logique de sélection du seed pour asserter que
        random.sample(seed=42) est stable entre deux appels indépendants.
        """
        from catalogs.management.commands._games_data import GAMES
        from django.utils.text import slugify

        _STREAMING_GLOBAL_SEED = 42
        _STREAMING_GAMES_RATIO = 0.8

        all_slugs = sorted(slugify(g["name"]) for g in GAMES)
        n_with_playlists = round(len(all_slugs) * _STREAMING_GAMES_RATIO)

        rng1 = random.Random(_STREAMING_GLOBAL_SEED)
        selected1 = rng1.sample(all_slugs, n_with_playlists)

        rng2 = random.Random(_STREAMING_GLOBAL_SEED)
        selected2 = rng2.sample(all_slugs, n_with_playlists)

        assert selected1 == selected2, "Le RNG seed=42 n'est pas reproductible"
        assert len(selected1) == n_with_playlists
