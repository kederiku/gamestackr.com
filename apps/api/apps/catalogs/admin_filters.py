"""Filtres custom pour l'admin catalog. Séparé d'admin.py pour garder ce dernier lisible."""

from django.contrib import admin
from django.db.models import Exists, OuterRef

from .models import Asset, GameRelease


class HasAssetsFilter(admin.SimpleListFilter):
    """Affiche uniquement les jeux ayant (ou non) au moins un Asset."""

    title = "A des assets ?"
    parameter_name = "has_assets"

    def lookups(self, request, model_admin):
        return (("yes", "Oui"), ("no", "Non"))

    def queryset(self, request, queryset):
        subq = Asset.objects.filter(game_id=OuterRef("pk"))
        if self.value() == "yes":
            return queryset.filter(Exists(subq))
        if self.value() == "no":
            return queryset.filter(~Exists(subq))
        return queryset


class HasReleasesFilter(admin.SimpleListFilter):
    title = "A des releases ?"
    parameter_name = "has_releases"

    def lookups(self, request, model_admin):
        return (("yes", "Oui"), ("no", "Non"))

    def queryset(self, request, queryset):
        subq = GameRelease.objects.filter(game_id=OuterRef("pk"))
        if self.value() == "yes":
            return queryset.filter(Exists(subq))
        if self.value() == "no":
            return queryset.filter(~Exists(subq))
        return queryset


class MissingDescriptionFilter(admin.SimpleListFilter):
    """Aide à la data quality : repérer les jeux avec description vide."""

    title = "Description"
    parameter_name = "description_state"

    def lookups(self, request, model_admin):
        return (("missing", "Manquante"), ("present", "Présente"))

    def queryset(self, request, queryset):
        if self.value() == "missing":
            return queryset.filter(description="")
        if self.value() == "present":
            return queryset.exclude(description="")
        return queryset
