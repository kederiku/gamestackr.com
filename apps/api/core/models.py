"""Modèles de base ABSTRAITS partagés par toutes les apps.

Montés dans `core` (couche transverse) plutôt que dans `catalogs` : ainsi
`streaming`, `favorites`, etc. n'ont plus à dépendre de `catalogs` juste pour
leurs classes de base (rangement des frontières — cf. #11).

Ces modèles sont abstraits (`Meta.abstract = True`) : ils ne créent aucune table
et ne sont jamais enregistrés dans le registre d'apps. Le fait que `core` ne soit
pas une app Django (absent d'INSTALLED_APPS) est donc sans conséquence — un modèle
abstrait n'a pas besoin d'`app_label`, seul le modèle concret enfant en porte un
(celui de son app).
"""

from django.db import models
from django.utils.text import slugify


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class SluggedModel(TimeStampedModel):
    """Base abstraite pour les modèles à clef métier slug auto-générée.

    **Slug stable, jamais régénéré sur rename** : le slug est posé une seule fois
    à la création (si vide), puis figé. Renommer un Game ("Witcher 3" → "Witcher III")
    ne change pas le slug — c'est volontaire pour préserver les URLs publiques
    (SEO + bookmarks). Pour forcer un nouveau slug, le mettre à `""` avant save()
    ou le réécrire manuellement.
    """

    name: models.CharField
    slug: models.SlugField

    class Meta:
        abstract = True

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)
