"""Backfill complémentaire de `published_at`.

La migration 0024 n'avait marqué « publiés » que les Game existant À CETTE
ÉPOQUE. Les Game créés ENTRE 0024 et 0037 (qui a posé `default=timezone.now`)
sont restés `published_at=NULL` faute de défaut — soit ~40 % du catalogue seedé.
Depuis que le filtre `GameQuerySet.published()` est enforced (commit visibilité
publique), ces jeux ont silencieusement disparu de l'API publique (liste +
détail) alors qu'ils étaient censés être visibles.

On backfille donc tous les NULL restants avec `published_at = created_at`, comme
0024. Les nouveaux Game continuent de partir publiés (default=now) ; seul un
« Dépublier » explicite en admin remet le champ à NULL.
"""

from django.db import migrations, models


def backfill_remaining(apps, schema_editor):
    Game = apps.get_model("catalogs", "Game")
    # UPDATE atomique unique (pas de save() loop) → ne déclenche aucun signal,
    # donc pas d'entrée HistoricalGame parasite.
    Game.objects.filter(published_at__isnull=True).update(published_at=models.F("created_at"))


class Migration(migrations.Migration):
    dependencies = [
        ("catalogs", "0037_alter_game_published_at_and_more"),
    ]

    operations = [
        # Reverse no-op : on ne sait pas quels Game étaient NULL d'origine, et le
        # défaut du champ est désormais « publié » — re-NULLer serait régressif.
        migrations.RunPython(backfill_remaining, migrations.RunPython.noop),
    ]
