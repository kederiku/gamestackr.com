"""Signals catalogs.

django-cleanup gère la suppression du fichier original lié à `Asset.image`,
mais ne connaît pas les variantes WebP dérivées (générées séparément dans
image_processing). On nettoie celles-ci ici pour ne pas laisser d'orphelins
sur le filesystem au delete.
"""

from django.db.models.signals import post_delete
from django.dispatch import receiver

from . import image_processing
from .models import Asset, asset_storage


@receiver(post_delete, sender=Asset)
def delete_asset_variants(sender, instance: Asset, **kwargs) -> None:
    if instance.image and instance.image.name:
        image_processing.delete_variants_for(instance.image.name, asset_storage)
