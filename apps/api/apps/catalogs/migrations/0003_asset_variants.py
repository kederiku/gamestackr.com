from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('catalogs', '0002_alter_asset_image'),
    ]

    operations = [
        migrations.AddField(
            model_name='asset',
            name='width',
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddField(
            model_name='asset',
            name='height',
            field=models.PositiveIntegerField(default=0),
        ),
        migrations.AddField(
            model_name='asset',
            name='blurhash',
            field=models.CharField(blank=True, max_length=40),
        ),
        migrations.AddField(
            model_name='asset',
            name='variants_generated_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
