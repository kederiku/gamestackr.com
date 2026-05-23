"""Force toutes les tables `streaming_*` à utf8mb4 pour supporter les
caractères 4-bytes (emojis 🎮, glyphes Unicode supplémentaires, etc.).

Contexte : sur MariaDB en shared hosting (o2switch), les bases sont parfois
créées avec un charset par défaut `latin1` ou `utf8mb3`. La connexion
Django est bien forcée en utf8mb4 (cf. `core/settings/base.py`), mais les
colonnes CHAR/VARCHAR/TEXT héritent du charset de la table à la création.

Quand on importe un titre YouTube qui contient un emoji (typique chez
les creators gaming → "🎮 Let's Play..."), MariaDB rejette l'INSERT avec
`ERROR 1366: Incorrect string value: '\\xF0\\x9F\\x8E\\xAE...'`.

Cette migration convertit chaque table de l'app `streaming` (creator,
playlist, video) en utf8mb4. Idempotent : si une table est déjà en
utf8mb4 le `CONVERT TO` est un no-op effectif côté schéma.

Pas d'effet sur SQLite ou autres backends (skip silencieux).
"""

from django.db import migrations


# Tables à convertir. La liste est explicite plutôt qu'un scan
# `information_schema` pour être sûr de ce qui est touché.
STREAMING_TABLES = ("streaming_creator", "streaming_playlist", "streaming_video")


def convert_to_utf8mb4(apps, schema_editor):
    """Convertit chaque table en utf8mb4 si on est sur MariaDB/MySQL."""
    if schema_editor.connection.vendor != "mysql":
        return  # SQLite / Postgres / etc. → pas concerné

    with schema_editor.connection.cursor() as cursor:
        for table in STREAMING_TABLES:
            # `CONVERT TO CHARACTER SET utf8mb4` change la default + convertit
            # toutes les colonnes char/varchar/text. Sur des tables petites
            # (~quelques milliers de lignes max), c'est instantané.
            cursor.execute(
                f"ALTER TABLE `{table}` CONVERT TO CHARACTER SET utf8mb4 "
                f"COLLATE utf8mb4_unicode_ci"
            )


def noop(apps, schema_editor):
    """Reverse no-op : on ne reconverti pas vers latin1/utf8mb3 (perte de
    données sur les rows contenant des emojis déjà insérés)."""
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("streaming", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(convert_to_utf8mb4, noop),
    ]
