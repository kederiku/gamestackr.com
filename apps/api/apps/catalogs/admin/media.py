from django.contrib import admin, messages
from django.shortcuts import redirect
from django.urls import reverse_lazy
from simple_history.admin import SimpleHistoryAdmin
from unfold.admin import ModelAdmin
from unfold.decorators import action, display
from unfold.enums import ActionVariant

from core.admin.history import HistoryReadabilityMixin
from core.admin.mixins import UpdatedAtOrderingMixin
from core.admin.widgets import image_thumb

from ..models import Asset, AssetVariantStatus, ReleaseAsset

# Mapping centralisé : un seul endroit où mapper status -> couleur badge.
# Réutilisé par AssetAdmin et ReleaseAssetAdmin.
VARIANTS_STATUS_LABELS = {
    AssetVariantStatus.READY: "success",
    AssetVariantStatus.PENDING: "warning",
    AssetVariantStatus.FAILED: "danger",
}


class VariantsStatusFilter(admin.SimpleListFilter):
    """Filtre rapide sur le pipeline image. Utilisé par AssetAdmin + ReleaseAssetAdmin."""

    title = "État des variantes"
    parameter_name = "variants_status_quick"

    def lookups(self, request, model_admin):
        return (
            ("pending", "À régénérer (PENDING)"),
            ("failed", "Échec (FAILED)"),
            ("ready", "Prêtes (READY)"),
        )

    def queryset(self, request, queryset):
        mapping = {
            "pending": AssetVariantStatus.PENDING,
            "failed": AssetVariantStatus.FAILED,
            "ready": AssetVariantStatus.READY,
        }
        if self.value() in mapping:
            return queryset.filter(variants_status=mapping[self.value()])
        return queryset


def _mark_for_regeneration(modeladmin, request, queryset):
    """Action partagée Asset/ReleaseAsset : repasse variants_status à PENDING."""
    updated = queryset.update(variants_status=AssetVariantStatus.PENDING)
    modeladmin.message_user(
        request, f"{updated} média(s) marqué(s) pour régénération.", level=messages.SUCCESS
    )


_mark_for_regeneration.short_description = "Marquer pour régénération des variantes"


class AssetAdmin(UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin):
    list_display = ("thumb", "game", "type", "order", "show_variants_status", "updated_at")
    list_filter = ("type", VariantsStatusFilter)
    search_fields = ("game__name",)
    autocomplete_fields = ("game",)
    list_select_related = ("game",)
    list_editable = ("order",)
    readonly_fields = (
        "width",
        "height",
        "blurhash",
        "variants_available",
        "variants_generated_at",
        "variants_attempts",
        "variants_pending_old_name",
        "created_at",
        "updated_at",
    )
    actions = (_mark_for_regeneration,)
    actions_row = ("regenerate_one",)
    # Évite le COUNT(*) sur la pagination (peut peser sur les grosses tables).
    show_full_result_count = False

    @display(description="Aperçu")
    def thumb(self, obj):
        return image_thumb(obj.image, size=48)

    @display(description="Variantes", ordering="variants_status", label=VARIANTS_STATUS_LABELS)
    def show_variants_status(self, obj):
        return obj.variants_status, obj.get_variants_status_display()

    @action(
        description="Régénérer",
        url_path="regenerate-one",
        icon="refresh",
        variant=ActionVariant.WARNING,
    )
    def regenerate_one(self, request, object_id: int):
        # Action 1-clic par ligne : pas besoin de cocher + dérouler le menu.
        Asset.objects.filter(pk=object_id).update(variants_status=AssetVariantStatus.PENDING)
        messages.success(request, "Asset marqué pour régénération.")
        return redirect(reverse_lazy("admin:catalogs_asset_changelist"))


class ReleaseAssetAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    list_display = (
        "thumb",
        "release",
        "type",
        "order",
        "show_variants_status",
        "updated_at",
    )
    list_filter = ("type", VariantsStatusFilter)
    # `=release__barcode` : match exact pour le scan EAN.
    search_fields = ("=release__barcode", "release__game__name")
    search_help_text = "Scan EAN/UPC (match exact) ou recherche par nom de jeu."
    autocomplete_fields = ("release",)
    list_select_related = ("release", "release__game")
    list_editable = ("order",)
    readonly_fields = (
        "width",
        "height",
        "blurhash",
        "variants_available",
        "variants_generated_at",
        "variants_attempts",
        "variants_pending_old_name",
        "created_at",
        "updated_at",
    )
    actions = (_mark_for_regeneration,)
    actions_row = ("regenerate_one",)
    show_full_result_count = False

    @display(description="Aperçu")
    def thumb(self, obj):
        return image_thumb(obj.image, size=48)

    @display(description="Variantes", ordering="variants_status", label=VARIANTS_STATUS_LABELS)
    def show_variants_status(self, obj):
        return obj.variants_status, obj.get_variants_status_display()

    @action(
        description="Régénérer",
        url_path="regenerate-one",
        icon="refresh",
        variant=ActionVariant.WARNING,
    )
    def regenerate_one(self, request, object_id: int):
        ReleaseAsset.objects.filter(pk=object_id).update(variants_status=AssetVariantStatus.PENDING)
        messages.success(request, "Cover marquée pour régénération.")
        return redirect(reverse_lazy("admin:catalogs_releaseasset_changelist"))
