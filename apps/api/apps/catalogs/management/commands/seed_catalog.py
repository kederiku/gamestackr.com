"""Seed le catalogue : 28 genres, ~90 franchises et ~175 jeux réels.

Idempotent (get_or_create sur slug) : peut être rejouée sans créer de doublons.
Source unique des données du catalogue de démo (les genres ne sont plus seedés
par migration data, tout passe par cette commande).

Plusieurs franchises ont 2-6 entrées (Final Fantasy, Zelda, Mario, Resident Evil,
God of War, Pokémon, Call of Duty, etc.) pour faciliter les tests de filtre
par franchise et de pagination.
"""

from catalogs.models import Franchise, Game, Genre
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from ._games_data import GAMES, GENRE_NAMES


class Command(BaseCommand):
    help = "Seed le catalogue avec 100 jeux, leurs franchises et genres associés."

    def add_arguments(self, parser):
        parser.add_argument(
            "--clear",
            action="store_true",
            help=(
                "Supprime tous les jeux et franchises existants avant le seed. "
                "Les genres ne sont jamais supprimés."
            ),
        )

    @transaction.atomic
    def handle(self, *args, clear: bool = False, **kwargs) -> None:
        if clear:
            n_games = Game.objects.count()
            n_franchises = Franchise.objects.count()
            Game.objects.all().delete()
            Franchise.objects.all().delete()
            self.stdout.write(
                self.style.WARNING(f"✗ {n_games} jeux et {n_franchises} franchises supprimés.")
            )

        # 1. Genres (upsert sur slug)
        genres_by_name: dict[str, Genre] = {}
        for name in GENRE_NAMES:
            genre, _ = Genre.objects.get_or_create(
                slug=slugify(name),
                defaults={"name": name},
            )
            genres_by_name[name] = genre
        self.stdout.write(f"→ {len(genres_by_name)} genres en place")

        # 2. Franchises (déduit depuis la liste des jeux)
        franchise_names = sorted({g["franchise"] for g in GAMES})
        franchises_by_name: dict[str, Franchise] = {}
        for name in franchise_names:
            franchise, _ = Franchise.objects.get_or_create(
                slug=slugify(name),
                defaults={"name": name},
            )
            franchises_by_name[name] = franchise
        self.stdout.write(f"→ {len(franchises_by_name)} franchises en place")

        # 3. Jeux
        created = 0
        updated = 0
        for entry in GAMES:
            game, was_created = Game.objects.get_or_create(
                slug=slugify(entry["name"]),
                defaults={
                    "name": entry["name"],
                    "description": entry["description"],
                },
            )
            # M2M (idempotent : .set remplace si rejoué)
            game.genres.set([genres_by_name[g] for g in entry["genres"]])
            game.franchises.set([franchises_by_name[entry["franchise"]]])
            if was_created:
                created += 1
            else:
                # Met à jour la description si changée
                if game.description != entry["description"] or game.name != entry["name"]:
                    game.name = entry["name"]
                    game.description = entry["description"]
                    game.save()
                updated += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"✓ Seed terminée : {created} jeux créés, {updated} mis à jour. "
                f"Total : {Game.objects.count()} jeux, "
                f"{Franchise.objects.count()} franchises, "
                f"{Genre.objects.count()} genres."
            )
        )
