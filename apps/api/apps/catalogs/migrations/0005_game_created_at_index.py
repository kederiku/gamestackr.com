from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('catalogs', '0004_tag_game_tags'),
    ]

    operations = [
        migrations.AddIndex(
            model_name='game',
            index=models.Index(
                fields=['-created_at', '-id'],
                name='catalogs_ga_created_dbf33f_idx',
            ),
        ),
    ]
