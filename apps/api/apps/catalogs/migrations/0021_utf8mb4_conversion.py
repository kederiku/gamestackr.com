"""Force toutes les tables `catalogs_*` à utf8mb4.

Cf. `streaming/migrations/0002_utf8mb4_conversion.py` pour la rationale.
Même problème côté catalogs : un admin qui colle un emoji dans le nom
d'un Genre, Tag, ou la description d'un Game se retrouverait avec un 500.

Idempotent (CONVERT TO no-op si déjà utf8mb4). Skip pour les non-MySQL.
"""

from django.db import migrations


# Toutes les tables exposées par les modèles catalogs (incl. les tables
# de liaison M2M auto-générées). Liste explicite pour visibilité.
CATALOGS_TABLES = (
    "catalogs_country",
    "catalogs_genre",
    "catalogs_franchise",
    "catalogs_tag",
    "catalogs_company",
    "catalogs_platform",
    "catalogs_regiongroup",
    "catalogs_game",
    "catalogs_gamerelease",
    "catalogs_gamecompany",
    "catalogs_gameagerating",
    "catalogs_agerating",
    "catalogs_contentdescriptor",
    "catalogs_ratingorganization",
    "catalogs_asset",
    "catalogs_releaseasset",
    # Tables de liaison M2M (auto-générées par Django)
    "catalogs_gamerelease_countries",
    "catalogs_regiongroup_countries",
    "catalogs_game_genres",
    "catalogs_game_franchises",
    "catalogs_game_tags",
    "catalogs_gameagerating_descriptors",
)


def convert_to_utf8mb4(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return

    with schema_editor.connection.cursor() as cursor:
        for table in CATALOGS_TABLES:
            cursor.execute(
                f"ALTER TABLE `{table}` CONVERT TO CHARACTER SET utf8mb4 "
                f"COLLATE utf8mb4_unicode_ci"
            )


def noop(apps, schema_editor):
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("catalogs", "0020_contentdescriptor_description"),
    ]

    operations = [
        migrations.RunPython(convert_to_utf8mb4, noop),
    ]
