from django.contrib import admin, messages
from django.db.models import Exists, OuterRef
from django.utils.html import format_html
from simple_history.admin import SimpleHistoryAdmin
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

from core.admin.history import HistoryReadabilityMixin
from core.admin.mixins import ExtraOnCreateOnlyInline, UpdatedAtOrderingMixin

from ..admin_filters import (
    HasAssetsFilter,
    HasReleasesFilter,
    MissingDescriptionFilter,
    PublishedFilter,
)
from ..models import (
    Asset,
    AssetVariantStatus,
    Game,
    GameAgeRating,
    GameAlternativeName,
    GameCompany,
    GameExternalLink,
    GameRelease,
    ReleaseAsset,
)


class AssetInline(ExtraOnCreateOnlyInline, TabularInline):
    model = Asset
    fields = ("type", "image", "alt_text", "order", "variants_status")
    readonly_fields = ("variants_status",)
    show_change_link = True  # accès au change form pour gérer width/height/blurhash
    tab = True  # rend l'inline en onglet (cf. unfold)


class GameCompanyInline(ExtraOnCreateOnlyInline, TabularInline):
    model = GameCompany
    autocomplete_fields = ("company",)
    fields = ("role", "company")
    tab = True


class GameReleaseInline(ExtraOnCreateOnlyInline, TabularInline):
    model = GameRelease
    autocomplete_fields = ("platform",)
    fields = ("platform", "edition", "is_worldwide", "release_date", "status", "barcode")
    show_change_link = True
    tab = True


class GameAgeRatingInline(ExtraOnCreateOnlyInline, TabularInline):
    model = GameAgeRating
    autocomplete_fields = ("age_rating",)
    filter_horizontal = ("descriptors",)
    fields = ("age_rating", "descriptors")
    tab = True


class GameAlternativeNameInline(ExtraOnCreateOnlyInline, TabularInline):
    model = GameAlternativeName
    fields = ("kind", "language", "name", "comment")
    show_change_link = True
    tab = True


class GameExternalLinkInline(ExtraOnCreateOnlyInline, TabularInline):
    model = GameExternalLink
    fields = ("kind", "url")
    show_change_link = True
    tab = True


# ----------------------------------------------------------------------
# Game
# ----------------------------------------------------------------------


class GameAdmin(UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin):
    list_display = (
        "name",
        "slug",
        "category",
        "show_status",
        "show_publication",
        "first_release_year",
        "data_quality",
        "updated_at",
    )
    search_fields = ("name", "slug")
    search_help_text = "Recherche par nom ou slug. Astuce : essaie aussi les filtres latéraux."
    compressed_fields = True  # formulaire compact (cf. unfold)
    warn_unsaved_form = True  # avertit si on quitte la page avec des modifs

    def get_queryset(self, request):
        # Annote 2 booléens (Exists subqueries) pour `data_quality` SANS N+1.
        # Une seule query SQL pour tout le changelist (50+ rows).
        qs = super().get_queryset(request)
        return qs.annotate(
            _has_assets=Exists(Asset.objects.filter(game_id=OuterRef("pk"))),
            _has_releases=Exists(GameRelease.objects.filter(game_id=OuterRef("pk"))),
        )

    @display(description="Qualité")
    def data_quality(self, obj):
        # Chip coloré qui résume les "trous" du jeu : assets, releases, description.
        # Vert = complet, orange = 1 manque, rouge = 2+ manques.
        missing = []
        if not getattr(obj, "_has_assets", True):
            missing.append("assets")
        if not getattr(obj, "_has_releases", True):
            missing.append("releases")
        if not (obj.description or "").strip():
            missing.append("description")
        if not missing:
            return format_html(
                '<span style="background:#16a34a22;color:#16a34a;padding:2px 8px;'
                'border-radius:4px;font-size:.85em">✓ Complet</span>'
            )
        color = "#ea580c" if len(missing) == 1 else "#dc2626"
        bg = "#ea580c22" if len(missing) == 1 else "#dc262622"
        return format_html(
            '<span style="background:{};color:{};padding:2px 8px;border-radius:4px;'
            'font-size:.85em" title="Manquant : {}">⚠ {}</span>',
            bg,
            color,
            ", ".join(missing),
            ", ".join(missing),
        )

    # `RelatedOnlyFieldListFilter` n'affiche que les valeurs effectivement
    # liées à un Game, donc le sidebar scale avec l'usage et non avec la
    # taille des tables (utile pour `tags` qui peut grandir).
    list_filter = (
        "category",
        "status",
        PublishedFilter,
        ("genres", admin.RelatedOnlyFieldListFilter),
        ("franchises", admin.RelatedOnlyFieldListFilter),
        ("tags", admin.RelatedOnlyFieldListFilter),
        HasAssetsFilter,
        HasReleasesFilter,
        MissingDescriptionFilter,
    )
    prepopulated_fields = {"slug": ("name",)}
    filter_horizontal = ("genres", "franchises", "tags")
    # `included_games` en autocomplete (et non filter_horizontal) : le widget
    # M2M par défaut charge TOUS les Games dans deux listes, ce qui devient
    # lent à mesure que le catalogue grandit.
    autocomplete_fields = ("parent_game", "included_games")
    inlines = (
        AssetInline,
        GameCompanyInline,
        GameReleaseInline,
        GameAgeRatingInline,
        GameAlternativeNameInline,
        GameExternalLinkInline,
    )
    readonly_fields = ("created_at", "updated_at")
    save_on_top = True
    list_per_page = 50
    list_select_related = ("parent_game",)
    actions = ("regenerate_all_variants", "publish_now", "unpublish_now")
    fieldsets = (
        ("Identité", {"fields": ("name", "slug", "category", "status", "first_release_year")}),
        ("Description", {"fields": ("description",)}),
        ("Publication", {"fields": ("published_at",)}),
        (
            "Relations",
            {
                "fields": ("parent_game", "included_games", "genres", "franchises", "tags"),
                "classes": ("collapse",),
            },
        ),
        ("Métadonnées", {"fields": ("created_at", "updated_at"), "classes": ("collapse",)}),
    )

    @display(
        description="Status",
        ordering="status",
        label={
            Game.Status.RELEASED: "success",
            Game.Status.EARLY_ACCESS: "info",
            Game.Status.BETA: "info",
            Game.Status.ALPHA: "warning",
            Game.Status.CANCELLED: "danger",
            Game.Status.RUMORED: "warning",
        },
    )
    def show_status(self, obj):
        return obj.status, obj.get_status_display()

    @display(
        description="Publication",
        ordering="published_at",
        label={True: "success", False: "warning"},
    )
    def show_publication(self, obj):
        # Pour le filtre de label : True = publié (vert), False = brouillon (orange).
        if obj.published_at:
            return True, f"Publié {obj.published_at:%d/%m/%y}"
        return False, "Brouillon"

    @admin.action(description="Publier maintenant")
    def publish_now(self, request, queryset):
        from django.utils import timezone

        # On ne ré-écrit pas les `published_at` déjà fixés (préserve l'horodatage
        # de publication initial — utile pour le tri "publié récemment").
        updated = queryset.filter(published_at__isnull=True).update(published_at=timezone.now())
        self.message_user(request, f"{updated} jeu(x) publié(s).", level=messages.SUCCESS)

    @admin.action(description="Repasser en brouillon")
    def unpublish_now(self, request, queryset):
        updated = queryset.update(published_at=None)
        self.message_user(
            request, f"{updated} jeu(x) repassé(s) en brouillon.", level=messages.WARNING
        )

    @admin.action(description="Régénérer toutes les variantes d'assets")
    def regenerate_all_variants(self, request, queryset):
        # Force la régénération en passant variants_status=PENDING sur tous les
        # Asset des jeux sélectionnés. Le cron `process_pending_assets` (ou la
        # prochaine sauvegarde) prendra le relais.
        asset_count = Asset.objects.filter(game__in=queryset).update(
            variants_status=AssetVariantStatus.PENDING
        )
        cover_count = ReleaseAsset.objects.filter(release__game__in=queryset).update(
            variants_status=AssetVariantStatus.PENDING
        )
        self.message_user(
            request,
            f"{asset_count} asset(s) + {cover_count} cover(s) marqué(s) pour régénération.",
            level=messages.SUCCESS,
        )


# ----------------------------------------------------------------------
# Game alternative names (noms alternatifs : original, localisés, alias)
# ----------------------------------------------------------------------


class GameAlternativeNameAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    list_display = ("name", "game", "kind", "language", "comment", "updated_at")
    list_filter = ("kind", "language")
    search_fields = ("name", "game__name")
    search_help_text = "Recherche par nom alternatif ou par nom de jeu."
    autocomplete_fields = ("game",)
    list_select_related = ("game",)
    compressed_fields = True
    warn_unsaved_form = True
