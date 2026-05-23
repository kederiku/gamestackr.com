"""Force les tables `catalogs_historical*` à utf8mb4.

Les migrations 0023 / 0025 / 0026 ont créé les tables historiques via
`HistoricalRecords()` (django-simple-history), qui utilise le CREATE TABLE
standard Django. Sur MariaDB où le default charset du schema n'est PAS
utf8mb4 (cas o2switch), les tables historiques héritent du default
(latin1 / utf8mb3) → un INSERT avec un caractère hors BMP basique (ex:
`ł` dans Wrocław pour Critical Hit Games) explose en `(1366) Incorrect
string value`.

La migration 0021_utf8mb4_conversion avait converti les tables existantes
mais ne pouvait pas anticiper les Historical*. On répète ici le même
pattern pour les 12 nouvelles tables.

Idempotent : `CONVERT TO CHARACTER SET utf8mb4` no-op si déjà en utf8mb4.
Skip pour les non-MySQL (SQLite en CI / tests locaux SQLite).
"""

from django.db import migrations

HISTORICAL_TABLES = (
    # Cœur métier
    "catalogs_historicalgame",
    "catalogs_historicalgamerelease",
    "catalogs_historicalasset",
    "catalogs_historicalreleaseasset",
    # Taxonomies
    "catalogs_historicalgenre",
    "catalogs_historicalfranchise",
    "catalogs_historicaltag",
    "catalogs_historicalcompany",
    "catalogs_historicalplatform",
    # Classifications
    "catalogs_historicalratingorganization",
    "catalogs_historicalagerating",
    "catalogs_historicalcontentdescriptor",
)


def convert_to_utf8mb4(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    with schema_editor.connection.cursor() as cursor:
        # 1) Convertit les tables Historical* existantes (fix immédiat du bug).
        for table in HISTORICAL_TABLES:
            cursor.execute(
                f"ALTER TABLE `{table}` CONVERT TO CHARACTER SET utf8mb4 "
                f"COLLATE utf8mb4_unicode_ci"
            )

        # 2) Définit utf8mb4 comme default du schema → toute future table
        # créée par Django (M2M auto-générées, Historical* sur d'autres apps,
        # etc.) sera en utf8mb4 sans nouvelle migration manuelle.
        # On wrap en try/except : sur certains hébergements partagés l'user
        # MariaDB n'a pas le privilege ALTER sur DATABASE (rare mais possible).
        # Le fix #1 suffit pour le bug actuel ; le #2 est de la prévention.
        try:
            cursor.execute(
                "ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        except Exception as exc:  # noqa: BLE001 — best-effort, on log et on continue
            import logging

            logging.getLogger(__name__).warning(
                "ALTER DATABASE utf8mb4 skipped (privilege manquant ?) : %s", exc
            )


def noop(apps, schema_editor):
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("catalogs", "0026_historicalagerating_historicalcompany_and_more"),
    ]

    operations = [
        migrations.RunPython(convert_to_utf8mb4, noop),
    ]
