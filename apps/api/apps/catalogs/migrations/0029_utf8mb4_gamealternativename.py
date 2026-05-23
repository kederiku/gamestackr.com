"""Force `catalogs_gamealternativename` + `catalogs_historicalgamealternativename`
en utf8mb4. Pattern identique à 0027_utf8mb4_historical_tables.

Indispensable car le `ALTER DATABASE CHARACTER SET utf8mb4` de la migration
0027 est wrappé dans un try/except (peut avoir échoué silencieusement sur
o2switch faute de privilège) — on est défensif et on convertit explicitement
les nouvelles tables créées par 0028.

Idempotent : `CONVERT TO` no-op si déjà utf8mb4. Skip pour les non-MySQL
(SQLite en CI).
"""

from django.db import migrations

NEW_TABLES = (
    "catalogs_gamealternativename",
    "catalogs_historicalgamealternativename",
)


def convert_to_utf8mb4(apps, schema_editor):
    if schema_editor.connection.vendor != "mysql":
        return
    with schema_editor.connection.cursor() as cursor:
        for table in NEW_TABLES:
            cursor.execute(
                f"ALTER TABLE `{table}` CONVERT TO CHARACTER SET utf8mb4 "
                f"COLLATE utf8mb4_unicode_ci"
            )


def noop(apps, schema_editor):
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("catalogs", "0028_historicalgamealternativename_gamealternativename"),
    ]

    operations = [
        migrations.RunPython(convert_to_utf8mb4, noop),
    ]
