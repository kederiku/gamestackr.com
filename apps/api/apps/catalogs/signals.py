"""Signals catalogs.

django-cleanup gère la suppression du fichier original lié à `Asset.image`,
mais ne connaît pas les variantes WebP dérivées (générées séparément dans
image_processing). On nettoie celles-ci ici pour ne pas laisser d'orphelins
sur le filesystem au delete.

On gère aussi la mise à jour automatique de `GameRelease.countries_hash` pour
maintenir la contrainte unique_together(game, platform, edition, countries_hash)
en réponse aux modifications de la M2M `countries` ou du flag `is_worldwide`.
"""

from django.db.models.signals import m2m_changed, post_delete, pre_save
from django.dispatch import receiver

from . import image_processing
from .models import Asset, GameRelease, RegionGroup, ReleaseAsset, asset_storage


@receiver(post_delete, sender=Asset)
def delete_asset_variants(sender, instance: Asset, **kwargs) -> None:
    if instance.image and instance.image.name:
        image_processing.delete_variants_for(instance.image.name, asset_storage)


@receiver(post_delete, sender=ReleaseAsset)
def delete_release_asset_variants(sender, instance: ReleaseAsset, **kwargs) -> None:
    if instance.image and instance.image.name:
        image_processing.delete_variants_for(instance.image.name, asset_storage)


@receiver(pre_save, sender=GameRelease)
def _gamerelease_pre_save_hash(sender, instance: GameRelease, **kwargs) -> None:
    """Recalcule countries_hash quand `is_worldwide` change.

    La M2M `countries` est gérée par `_gamerelease_m2m_hash` ci-dessous (les
    M2M ne sont pas accessibles avant le premier save()). Pour `is_worldwide`,
    on peut le faire en pre_save.
    """
    if instance.is_worldwide:
        instance.countries_hash = "WW"
    elif not instance.pk:
        # Création : pas encore de countries M2M dispo. Le hash sera mis à jour
        # via _gamerelease_m2m_hash au premier add() de countries.
        instance.countries_hash = ""
    else:
        # Update : recalcule depuis les countries actuelles si is_worldwide=False.
        # Si is_worldwide vient de passer de True à False, countries peut être vide
        # → hash vide jusqu'au prochain add().
        instance.countries_hash = instance.compute_countries_hash()


@receiver(m2m_changed, sender=GameRelease.countries.through)
def _gamerelease_m2m_hash(sender, instance: GameRelease, action: str, **kwargs) -> None:
    """Met à jour countries_hash après modification de la M2M `countries`."""
    if action not in ("post_add", "post_remove", "post_clear"):
        return
    new_hash = instance.compute_countries_hash()
    # update direct pour éviter une re-entrée save() qui déclencherait pre_save.
    GameRelease.objects.filter(pk=instance.pk).update(countries_hash=new_hash)
    instance.countries_hash = new_hash


@receiver(m2m_changed, sender=RegionGroup.countries.through)
def _region_group_m2m_hash(sender, instance: RegionGroup, action: str, **kwargs) -> None:
    """Met à jour countries_hash après modification de la M2M `countries` du groupe.

    Permet le matching O(1) `RegionGroup.objects.filter(countries_hash=X).first()`
    pour résoudre un drapeau de groupe à partir d'un set de countries.
    """
    if action not in ("post_add", "post_remove", "post_clear"):
        return
    new_hash = instance.compute_countries_hash()
    RegionGroup.objects.filter(pk=instance.pk).update(countries_hash=new_hash)
    instance.countries_hash = new_hash
