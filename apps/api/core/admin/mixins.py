"""Mixins partagés pour les ModelAdmin du projet."""


class UpdatedAtOrderingMixin:
    """Ordonne le changelist par `updated_at` desc — la dernière modif en haut.

    `ModelAdmin.ordering` prime sur `Model.Meta.ordering`, donc on écrase
    l'ordre métier (ex: `Game.Meta.ordering = ("name",)`) côté admin sans
    affecter l'API publique. Affecte aussi l'ordre des résultats autocomplete
    : utile en pratique car l'admin retourne souvent vers les enregistrements
    récemment édités.

    À n'appliquer qu'aux modèles qui héritent de TimeStampedModel."""

    ordering = ("-updated_at",)
