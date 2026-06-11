"""Admin feedback : file de traitement des messages de contact et signalements.

Les objets naissent uniquement via l'API publique (pas d'ajout manuel) ; le
contenu soumis est en lecture seule (on ne réécrit pas la parole d'un
utilisateur), seul le statut se traite — au détail ou via les actions de masse.
"""

from django.contrib import admin
from unfold.admin import ModelAdmin as UnfoldModelAdmin

from .models import ContactMessage, Report


class _InboundOnlyAdmin(UnfoldModelAdmin):
    def has_add_permission(self, request) -> bool:
        return False


@admin.register(ContactMessage)
class ContactMessageAdmin(_InboundOnlyAdmin):
    list_display = ("id", "name", "email", "subject", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("name", "email", "subject", "message")
    readonly_fields = ("name", "email", "subject", "message", "user", "created_at", "updated_at")
    fields = ("status", "name", "email", "subject", "message", "user", "created_at", "updated_at")
    actions = ("mark_resolved", "mark_spam")

    @admin.action(description="Marquer comme traités")
    def mark_resolved(self, request, queryset) -> None:
        queryset.update(status=ContactMessage.Status.RESOLVED)

    @admin.action(description="Marquer comme spam")
    def mark_spam(self, request, queryset) -> None:
        queryset.update(status=ContactMessage.Status.SPAM)


@admin.register(Report)
class ReportAdmin(_InboundOnlyAdmin):
    list_display = ("id", "target_label", "category", "status", "created_at")
    list_filter = ("status", "category")
    search_fields = ("message", "email", "game__name", "company__name", "video__title")
    readonly_fields = (
        "game",
        "company",
        "video",
        "category",
        "message",
        "email",
        "user",
        "created_at",
        "updated_at",
    )
    fields = (
        "status",
        "category",
        "game",
        "company",
        "video",
        "message",
        "email",
        "user",
        "created_at",
        "updated_at",
    )
    list_select_related = ("game", "company", "video")
    actions = ("mark_fixed", "mark_rejected")

    @admin.display(description="Cible")
    def target_label(self, obj: Report) -> str:
        return str(obj.target)

    @admin.action(description="Marquer comme corrigés")
    def mark_fixed(self, request, queryset) -> None:
        queryset.update(status=Report.Status.FIXED)

    @admin.action(description="Marquer comme rejetés")
    def mark_rejected(self, request, queryset) -> None:
        queryset.update(status=Report.Status.REJECTED)
