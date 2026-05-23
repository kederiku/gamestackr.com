"""Filtres custom pour l'admin catalog. Séparé d'admin.py pour garder ce dernier lisible."""

from django.contrib import admin
from django.db.models import Exists, OuterRef

from .models import Asset, CompanyEvent, GameRelease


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


class PublishedFilter(admin.SimpleListFilter):
    """Filtre brouillon vs publié — `published_at` IS NULL = brouillon."""

    title = "État de publication"
    parameter_name = "published_state"

    def lookups(self, request, model_admin):
        return (("published", "Publié"), ("draft", "Brouillon"))

    def queryset(self, request, queryset):
        if self.value() == "published":
            return queryset.filter(published_at__isnull=False)
        if self.value() == "draft":
            return queryset.filter(published_at__isnull=True)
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


class CompanyHasLogoFilter(admin.SimpleListFilter):
    """Data quality : studios sans logo uploadé (la fiche tombe sur le
    placeholder initial). Aide à prioriser les uploads manuels."""

    title = "Logo"
    parameter_name = "has_logo"

    def lookups(self, request, model_admin):
        return (("yes", "Présent"), ("no", "Manquant"))

    def queryset(self, request, queryset):
        if self.value() == "yes":
            return queryset.exclude(logo="")
        if self.value() == "no":
            return queryset.filter(logo="")
        return queryset


class CompanyHasEventsFilter(admin.SimpleListFilter):
    """Data quality : studios avec ou sans events timeline. Permet de
    repérer ceux qui restent à enrichir éditorialement."""

    title = "Timeline d'events"
    parameter_name = "has_events"

    def lookups(self, request, model_admin):
        return (("yes", "Avec events"), ("no", "Sans events"))

    def queryset(self, request, queryset):
        subq = CompanyEvent.objects.filter(company_id=OuterRef("pk"))
        if self.value() == "yes":
            return queryset.filter(Exists(subq))
        if self.value() == "no":
            return queryset.filter(~Exists(subq))
        return queryset
