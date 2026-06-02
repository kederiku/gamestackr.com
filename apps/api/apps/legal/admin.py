"""Admin des documents légaux — réservé aux superusers.

Le jeu de documents est fixe (pas d'ajout/suppression) ; on édite leur contenu,
leurs sections et la valeur des variables. `key`/`path`/`consent_type` sont en
lecture seule pour ne pas casser le routing web ni le lien au consentement.
"""

from django.contrib import admin
from unfold.admin import ModelAdmin as UnfoldModelAdmin
from unfold.admin import TabularInline

from .models import LegalDocument, LegalSection, LegalVariable


class _SuperuserOnlyAdmin:
    """Restreint tout l'accès (vue + édition) aux superusers."""

    def has_view_permission(self, request, obj=None) -> bool:
        return bool(request.user and request.user.is_superuser)

    def has_change_permission(self, request, obj=None) -> bool:
        return bool(request.user and request.user.is_superuser)

    def has_module_permission(self, request) -> bool:
        return bool(request.user and request.user.is_superuser)

    def has_add_permission(self, request) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


class LegalSectionInline(TabularInline):
    model = LegalSection
    extra = 0
    fields = ("order", "anchor", "heading", "body")
    ordering = ("order", "id")
    tab = True

    def has_add_permission(self, request, obj=None) -> bool:
        return bool(request.user and request.user.is_superuser)

    def has_change_permission(self, request, obj=None) -> bool:
        return bool(request.user and request.user.is_superuser)

    def has_delete_permission(self, request, obj=None) -> bool:
        return bool(request.user and request.user.is_superuser)


@admin.register(LegalDocument)
class LegalDocumentAdmin(_SuperuserOnlyAdmin, UnfoldModelAdmin):
    list_display = ("key", "title", "version", "consent_type", "updated_at")
    readonly_fields = ("key", "path", "consent_type", "updated_at")
    fields = (
        "key",
        "path",
        "consent_type",
        "title",
        "description",
        "version",
        "intro",
        "updated_at",
    )
    inlines = (LegalSectionInline,)


@admin.register(LegalVariable)
class LegalVariableAdmin(_SuperuserOnlyAdmin, UnfoldModelAdmin):
    list_display = ("key", "label", "value")
    readonly_fields = ("key", "label", "help_text")
    fields = ("key", "label", "help_text", "value")
