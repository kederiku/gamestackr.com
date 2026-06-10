"""Signals catalogs.

django-cleanup gère la suppression du fichier original lié à `Asset.image`,
mais ne connaît pas les variantes WebP dérivées (générées séparément dans
image_processing). On nettoie celles-ci ici pour ne pas laisser d'orphelins
sur le filesystem au delete.

On gère aussi la mise à jour automatique de `GameRelease.countries_hash` pour
maintenir la contrainte unique_together(game, platform, edition, countries_hash)
en réponse aux modifications de la M2M `countries` ou du flag `is_worldwide`.
"""

from contextlib import contextmanager

from django.apps import apps
from django.db import transaction
from django.db.models.signals import m2m_changed, post_delete, post_save, pre_save
from django.dispatch import receiver

from . import image_processing
from .cache import (
    invalidate_list_etag_cache,
    invalidate_region_groups_cache,
    invalidate_sitemap_cache,
    invalidate_year_range_cache,
)
from .models import Asset, Country, Game, GameRelease, RegionGroup, ReleaseAsset, asset_storage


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
    """Met à jour countries_hash après modification de la M2M `countries`.

    Sérialise les m2m_changed concurrents via select_for_update() sur la
    GameRelease : sous REPEATABLE READ, deux add() simultanés calculeraient
    chacun un hash sur un snapshot partiel des countries et le dernier commit
    écraserait l'autre → countries_hash corrompu. Le verrou de ligne force les
    handlers à s'exécuter l'un après l'autre ; le second relit alors les
    countries committées par le premier (lecture verrouillante = dernière
    version) et calcule le hash complet.
    """
    if action not in ("post_add", "post_remove", "post_clear"):
        return
    if not instance.pk:
        return
    with transaction.atomic():
        # Verrou de ligne : bloque jusqu'à ce qu'un handler concurrent sur la
        # même release ait committé. La lecture FOR UPDATE voit la dernière
        # version committée → le recalcul ci-dessous part d'un état à jour.
        locked = GameRelease.objects.select_for_update().get(pk=instance.pk)
        new_hash = locked.compute_countries_hash()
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
    invalidate_region_groups_cache()


@receiver(post_save, sender=RegionGroup)
@receiver(post_delete, sender=RegionGroup)
def _region_group_invalidate_cache(sender, **kwargs) -> None:
    """Tout changement (création / rename / flag swap / delete) sur un RegionGroup
    purge le cache global des hashes pour que la résolution `matching_group` voie
    immédiatement le nouvel état."""
    invalidate_region_groups_cache()


@receiver(post_save, sender=Country)
@receiver(post_delete, sender=Country)
def _country_invalidate_region_groups_cache(sender, **kwargs) -> None:
    """Country.delete cascade détruit silencieusement des liens M2M
    `RegionGroup.countries`. Sans ce signal, le cache `region_groups:by_hash`
    reste avec un hash référençant l'ancienne config. Un rename de code
    Country (admin only) impacte aussi `compute_countries_hash` indirectement.
    Coût d'invalidation = négligeable (1 SELECT au prochain accès)."""
    invalidate_region_groups_cache()


# ---------------------------------------------------------------------------
# Invalidation du cache ETag des listes quand une donnée catalogs/streaming
# bouge. Sinon le wrapper Redis de `_list_last_updated` (TTL 60s) servirait
# une valeur stale → l'ETag ne change pas immédiatement après un save → les
# clients reçoivent un 304 erroné.
#
# Le receiver est enregistré PAR SENDER (un connect par modèle concret des
# apps concernées — cf. `_connect_list_etag_invalidation()`), pas via un
# `@receiver(post_save)` global : celui-ci serait dispatché sur CHAQUE
# écriture du projet (login, flush watch-progress, toggle favori, blacklist
# de token…) pour ne filtrer par `app_label` qu'après coup en Python — et
# désactiverait au passage le fast-delete de TOUS les modèles (Django saute
# l'optimisation dès qu'un listener écoute le modèle supprimé).
# ---------------------------------------------------------------------------
_INVALIDATE_LIST_ETAG_APPS = {"catalogs", "streaming"}

# État de suspension des invalidations (cf. `suspend_catalog_cache_invalidation`).
# Globals de process : pensé pour les management commands / imports en lot,
# qui tournent dans leur propre process single-thread.
_invalidation_suspend_depth = 0
_invalidation_pending = False


def _invalidate_list_etag_on_catalog_change(sender, **kwargs) -> None:
    global _invalidation_pending
    if _invalidation_suspend_depth:
        _invalidation_pending = True
        return
    invalidate_list_etag_cache()
    # Le sitemap dépend des slugs Game/Creator + ids Tag + leur updated_at,
    # donc tout changement catalogs/streaming impose une régen.
    invalidate_sitemap_cache()


@contextmanager
def suspend_catalog_cache_invalidation():
    """Suspend l'invalidation ETag/sitemap le temps d'un bloc d'écritures en
    lot (seed, import…), puis invalide UNE seule fois à la sortie si au moins
    une écriture a eu lieu. Sans ça, chaque save() du lot bump les versions de
    cache (~2 hits Redis × nombre de rows écrites).

    Utilisable en context manager (`with …():`) ou en décorateur
    (`@suspend_catalog_cache_invalidation()`). Réentrant : seul le bloc le
    plus externe déclenche l'invalidation finale."""
    global _invalidation_suspend_depth, _invalidation_pending
    _invalidation_suspend_depth += 1
    try:
        yield
    finally:
        _invalidation_suspend_depth -= 1
        if _invalidation_suspend_depth == 0 and _invalidation_pending:
            _invalidation_pending = False
            invalidate_list_etag_cache()
            invalidate_sitemap_cache()


def _connect_list_etag_invalidation() -> None:
    """Connecte le receiver d'invalidation sur chaque modèle concret des apps
    catalogs/streaming (y compris les through M2M auto-créés, par parité avec
    l'ancien receiver global — un save() direct d'une row through doit toujours
    invalider). Appelé à l'import du module, lui-même importé par
    `CatalogsConfig.ready()` : le registre d'apps est alors peuplé, et les
    modèles ajoutés plus tard à ces apps sont couverts automatiquement.
    Idempotent via `dispatch_uid` (ready() peut tourner plusieurs fois)."""
    for app_label in sorted(_INVALIDATE_LIST_ETAG_APPS):
        for model in apps.get_app_config(app_label).get_models(include_auto_created=True):
            uid = f"catalogs:list_etag_invalidation:{model._meta.label_lower}"
            post_save.connect(
                _invalidate_list_etag_on_catalog_change, sender=model, dispatch_uid=uid
            )
            post_delete.connect(
                _invalidate_list_etag_on_catalog_change, sender=model, dispatch_uid=uid
            )


_connect_list_etag_invalidation()


@receiver(post_save, sender=Game)
@receiver(post_delete, sender=Game)
def _invalidate_year_range_on_game_change(sender, **kwargs) -> None:
    """Tout add/edit/delete de Game peut déplacer min/max first_release_year.
    On invalide systématiquement — recompute = 1 SELECT MIN/MAX, pas cher."""
    invalidate_year_range_cache()


@receiver(pre_save, sender=Game)
def _game_pre_save_is_listable(sender, instance: Game, **kwargs) -> None:
    """Maintient le dénormalisé `is_listable` au fil des changements de `category`
    (et à la création). La part « ≥1 playlist visible » des autres catégories est
    gérée par les signaux Playlist (streaming) : leurs playlists n'existent pas
    encore en pre_save d'un nouveau jeu. `update_fields` respecté pour ne pas
    recalculer (ni écraser la valeur posée par le signal Playlist via un `.update()`)
    lors d'un save() ciblé qui ne touche pas `category`."""
    update_fields = kwargs.get("update_fields")
    if update_fields is not None and "category" not in update_fields:
        return
    instance.is_listable = instance.compute_is_listable()
