"""Backfill : tous les Game existants sont marqués comme « publiés » avec
published_at = created_at, pour préserver leur visibilité côté API quand le
filtre `published_at__isnull=False` sera activé. Les NOUVEAUX Game créés après
cette migration partent en brouillon (published_at=NULL) — comportement voulu.
"""

from django.db import migrations, models


def backfill_published_at(apps, schema_editor):
    Game = apps.get_model("catalogs", "Game")
    # `update()` direct (pas de save() loop) → 1 seul UPDATE SQL atomique,
    # ne déclenche pas les signals (donc pas d'entrée HistoricalGame parasite).
    Game.objects.filter(published_at__isnull=True).update(published_at=models.F("created_at"))


def reverse_backfill(apps, schema_editor):
    # Reverse : remet tout en brouillon (utile uniquement en dev pour rollback).
    Game = apps.get_model("catalogs", "Game")
    Game.objects.update(published_at=None)


class Migration(migrations.Migration):
    dependencies = [
        ("catalogs", "0023_game_published_at_historicalasset_historicalgame_and_more"),
    ]

    operations = [
        migrations.RunPython(backfill_published_at, reverse_backfill),
    ]
