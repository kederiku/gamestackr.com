from django import forms
from django.contrib import admin, messages
from django.db.models import Count, Exists, OuterRef
from django.shortcuts import redirect
from django.urls import reverse_lazy
from django.utils.html import format_html
from simple_history.admin import SimpleHistoryAdmin
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import action, display
from unfold.enums import ActionVariant

from core.admin.history import HistoryReadabilityMixin
from core.admin.mixins import (
    ExtraOnCreateOnlyInline,
    UnfoldImportExportMixin,
    UpdatedAtOrderingMixin,
)
from core.admin.widgets import image_thumb

from .admin_filters import (
    CompanyHasEventsFilter,
    CompanyHasLogoFilter,
    HasAssetsFilter,
    HasReleasesFilter,
    MissingDescriptionFilter,
    PublishedFilter,
)
from .models import (
    AgeRating,
    Asset,
    AssetVariantStatus,
    Company,
    CompanyEvent,
    CompanyExternalLink,
    CompanyLogoHistory,
    CompanyNameHistory,
    ContentDescriptor,
    Country,
    Franchise,
    Game,
    GameAgeRating,
    GameAlternativeName,
    GameCompany,
    GameExternalLink,
    GameRelease,
    Genre,
    Platform,
    RatingOrganization,
    RegionGroup,
    ReleaseAsset,
    Tag,
)

# `admin.site` est un singleton — set ici, propagé partout. "—" plutôt que "-"
# est plus joli typographiquement pour les FK / fields nullables.
admin.site.empty_value_display = "—"

# Mapping centralisé : un seul endroit où mapper status -> couleur badge.
# Réutilisé par AssetAdmin et ReleaseAssetAdmin.
VARIANTS_STATUS_LABELS = {
    AssetVariantStatus.READY: "success",
    AssetVariantStatus.PENDING: "warning",
    AssetVariantStatus.FAILED: "danger",
}


# ----------------------------------------------------------------------
# Inlines
# ----------------------------------------------------------------------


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


class ReleaseAssetInline(ExtraOnCreateOnlyInline, TabularInline):
    model = ReleaseAsset
    fields = ("type", "image", "alt_text", "order", "variants_status")
    readonly_fields = ("variants_status",)
    show_change_link = True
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


@admin.register(Game)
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
# Taxonomies simples
# ----------------------------------------------------------------------


class _SluggedTaxonomyAdmin(
    UpdatedAtOrderingMixin,
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
    UnfoldImportExportMixin,
):
    """Base partagée pour les taxonomies simples (Genre, Franchise, Tag, Company).

    Toutes ces tables ont le même pattern admin : `name` + `slug` auto-rempli.
    Évite de copier-coller 5 classes ModelAdmin identiques. Import/export CSV
    activé : utile pour seed depuis Google Sheet. Historique simple_history
    activé : on suit les modifications de chaque taxonomie."""

    list_display = ("name", "slug")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Genre)
class GenreAdmin(_SluggedTaxonomyAdmin):
    pass


@admin.register(Franchise)
class FranchiseAdmin(_SluggedTaxonomyAdmin):
    pass


@admin.register(Tag)
class TagAdmin(_SluggedTaxonomyAdmin):
    pass


class CompanyEventInline(TabularInline):
    """Timeline éditoriale d'événements (fondation, acquisition, fusion,
    changement de logo…).

    `extra=1` : affiche une ligne vide au chargement, beaucoup plus
    découvrable que d'aller chercher le bouton "Add another" en bas de page.
    `autocomplete_fields` sur related_company / logo_history pour pointer
    une entité liée sans connaître son id."""

    model = CompanyEvent
    fk_name = "company"
    extra = 1
    autocomplete_fields = ("related_company", "logo_history")
    fields = (
        "year",
        "month",
        "kind",
        "title",
        "description",
        "related_company",
        "logo_history",
    )
    ordering = ("year", "month", "id")
    verbose_name_plural = "Timeline"
    tab = True  # rend l'inline en onglet (cf. unfold)


class CompanyNameHistoryInline(TabularInline):
    """Anciens noms d'un studio + slugs d'époque (redirect 302).

    Workflow rename : créer la ligne ici AVANT de modifier Company.slug
    pour ne pas casser les anciens liens. Cf. CompanyViewSet.get_object
    qui interroge cette table en fallback 404."""

    model = CompanyNameHistory
    extra = 1
    fields = ("name", "slug", "valid_from_year", "valid_to_year", "comment")
    verbose_name_plural = "Anciens noms"
    tab = True


class CompanyLogoHistoryInline(TabularInline):
    """Versions historiques du logo (frise éditoriale "Évolution du logo").

    L'admin upload chaque ancienne version avec ses dates de validité.
    Le logo *courant* reste sur Company.logo (non géré ici). Le preview
    `image_preview` rend une miniature 36px pour vérifier visuellement
    le bon fichier."""

    model = CompanyLogoHistory
    extra = 1
    fields = ("image_preview", "image", "valid_from_year", "valid_to_year", "comment")
    readonly_fields = ("image_preview",)
    verbose_name_plural = "Logos historiques"
    tab = True

    @display(description="Aperçu")
    def image_preview(self, obj):
        return image_thumb(obj.image, size=36) if obj.pk else "—"


class CompanyExternalLinkInline(TabularInline):
    """Liens externes du studio (Wikipédia, MobyGames, Twitter…)."""

    model = CompanyExternalLink
    extra = 1
    fields = ("kind", "url")
    verbose_name_plural = "Liens externes"
    tab = True


class CompanyAdminForm(forms.ModelForm):
    """Form admin avec help_texts ciblés.

    Pose les indications directement sous chaque input du formulaire admin
    — gain d'UX sans toucher au model (et donc sans migration vide juste
    pour de la doc). Le model garde des champs neutres, réutilisables
    par d'autres formulaires (DRF browsable API, mobile app, etc.) qui
    auront leurs propres help_texts si nécessaire."""

    class Meta:
        model = Company
        fields = "__all__"  # noqa: DJ007 — formulaire admin volontairement large (help_texts enrichis dispatchés sur tous les fields actuels et futurs)
        help_texts = {
            "name": "Nom officiel du studio. Le slug se génère automatiquement à partir de ce nom (modifiable ensuite).",
            "slug": "Identifiant URL (ex: /studios/<slug>/). Si renommé, ajouter l'ancien slug dans 'Anciens noms' pour préserver les liens externes.",
            "description": "Texte libre, multi-paragraphes. Affiché en prose sous le hero de la fiche.",
            "logo": "Logo courant. SVG (préféré) ou raster (PNG/JPG). Si tu remplaces le logo et veux préserver l'ancien dans la frise « Évolution du logo », ajoute d'abord une entrée « Logos historiques ». Sans logo, un placeholder coloré avec l'initiale est utilisé.",
            "country": "Pays du siège (HQ). Un seul — les studios multi-pays sont modélisés via filiales (parent/children).",
            "founded_year": "Année seule (ex: 1986). Pas de date complète — les sources publiques donnent rarement le jour.",
            "closed_year": "Année de fermeture si applicable (laisser vide si le studio est encore actif).",
            "status": "ACTIVE = opérationnel · ACQUIRED = racheté mais existe en filiale · MERGED = fusionné avec un autre · CLOSED = fermé · DEFUNCT = disparu.",
            "parent": "Maison mère / groupe propriétaire. Cycles interdits (validation Python).",
            "parent_relation": "Type de la relation avec le parent. Cohérent avec status : ACQUIRED implique souvent OWNED_BY / SUBSIDIARY_OF.",
        }


@admin.register(Company)
class CompanyAdmin(
    UpdatedAtOrderingMixin,
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
    UnfoldImportExportMixin,
):
    """Admin riche : fieldsets pour l'identité + métadonnées + affiliation,
    3 inlines (events / name_history / external_links), filtres data
    quality (logo manquant, sans events), `list_editable` pour basculer
    rapidement le statut sans ouvrir la fiche."""

    form = CompanyAdminForm
    list_display = (
        "logo_thumb",
        "name",
        "country",
        "status_badge",
        "founded_year",
        "closed_year",
        "events_count",
        "status",  # éditable inline
    )
    list_editable = ("status",)
    list_display_links = ("name",)
    list_filter = (
        "status",
        "country",
        "parent_relation",
        CompanyHasLogoFilter,
        CompanyHasEventsFilter,
    )
    search_fields = ("name", "slug")
    list_select_related = ("country", "parent")
    autocomplete_fields = ("country", "parent")
    prepopulated_fields = {"slug": ("name",)}
    inlines = (
        CompanyEventInline,
        CompanyNameHistoryInline,
        CompanyLogoHistoryInline,
        CompanyExternalLinkInline,
    )
    save_on_top = True
    # `"classes": ("tab",)` sur chaque fieldset → Unfold les rend comme
    # sous-onglets de l'onglet "Général", évite le mur de champs vertical
    # sur les studios riches (description multi-paragraphes + logo +
    # affiliation parent/relation).
    fieldsets = (
        (
            "Identité",
            {"fields": ("name", "slug", "description", "logo"), "classes": ("tab",)},
        ),
        (
            "Localisation & dates",
            {
                "fields": ("country", "founded_year", "closed_year", "status"),
                "classes": ("tab",),
            },
        ),
        (
            "Affiliation",
            {
                "fields": ("parent", "parent_relation"),
                "description": "Lie ce studio à sa maison mère (Sony Interactive, Microsoft, etc.). Laisser vide pour les indépendants.",
                "classes": ("tab",),
            },
        ),
    )

    def get_queryset(self, request):
        # Annotation events_count utilisée par la colonne list_display.
        # Pas distinct=True : un Company → N events, pas de produit cartésien.
        return super().get_queryset(request).annotate(_events_count=Count("events"))

    def save_model(self, request, obj, form, change):
        """Soft warnings sur les modifications "destructives" silencieuses :

        1. Slug change sans entrée NameHistory archivée → casse les anciens
           liens /studios/<old>/. CompanyViewSet.get_object fallback sur
           CompanyNameHistory pour le 302 — sans entrée, c'est un 404.
        2. Logo change sans entrée LogoHistory pour préserver l'ancien.
           OverwriteStorage écrase silencieusement le fichier disque ; on
           ne peut pas le récupérer ensuite pour la frise "Évolution".

        N'échec pas — les saves passent, l'admin garde la main pour les
        changements volontaires (correction typo / mauvais upload)."""
        if change and "slug" in form.changed_data:
            old_slug = form.initial.get("slug")
            if old_slug and not CompanyNameHistory.objects.filter(slug=old_slug).exists():
                messages.warning(
                    request,
                    f"Slug changé ({old_slug} → {obj.slug}) sans archive. "
                    f"Les anciens liens /studios/{old_slug}/ vont casser. "
                    f"Ajoute une entrée « Anciens noms » avec le slug "
                    f"« {old_slug} » pour activer la redirection 302.",
                )
        if change and "logo" in form.changed_data:
            # Pas d'entrée LogoHistory créée dans la même édition → l'admin
            # n'a probablement pas pensé à archiver. On l'invite à le faire,
            # mais on accepte le save (cas correction qualité d'image OK).
            has_logo_history = CompanyLogoHistory.objects.filter(company=obj).exists()
            if not has_logo_history:
                messages.warning(
                    request,
                    "Logo modifié — aucune version historique n'est archivée. "
                    "Pour préserver l'ancien dans la frise « Évolution du logo », "
                    "ajoute une entrée « Logos historiques » avec l'ancien "
                    "fichier et ses années de validité.",
                )
        super().save_model(request, obj, form, change)

    @display(description="Logo")
    def logo_thumb(self, obj: Company) -> str:
        return image_thumb(obj.logo, size=36)

    @display(
        description="Statut",
        label={
            "ACTIVE": "success",
            "ACQUIRED": "info",
            "MERGED": "warning",
            "CLOSED": "secondary",
            "DEFUNCT": "danger",
        },
    )
    def status_badge(self, obj: Company) -> str:
        # @display de Unfold rend un badge coloré ; on retourne le tuple
        # (valeur, label_visible) — Unfold matche le label sur la map ci-dessus.
        return obj.status, obj.get_status_display()

    @display(description="Events", ordering="_events_count")
    def events_count(self, obj: Company) -> str:
        count = getattr(obj, "_events_count", 0)
        return str(count) if count else "—"


@admin.register(CompanyEvent)
class CompanyEventAdmin(
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
):
    """Page d'admin standalone (en complément de l'inline) : utile pour
    auditer la timeline globale, filtrer par année, etc."""

    list_display = ("company", "year", "kind", "title", "related_company")
    list_filter = ("kind", "year")
    search_fields = ("title", "company__name", "related_company__name")
    autocomplete_fields = ("company", "related_company")
    list_select_related = ("company", "related_company")


@admin.register(CompanyNameHistory)
class CompanyNameHistoryAdmin(ModelAdmin):
    list_display = ("company", "name", "slug", "valid_from_year", "valid_to_year")
    search_fields = ("name", "slug", "company__name")
    autocomplete_fields = ("company",)
    list_select_related = ("company",)


@admin.register(CompanyLogoHistory)
class CompanyLogoHistoryAdmin(ModelAdmin):
    """Page standalone : audit cross-company des versions de logo + cible
    de l'autocomplete `logo_history` dans CompanyEventInline (DRF admin
    exige search_fields sur la cible pour que l'autocomplete fonctionne)."""

    list_display = ("logo_thumb", "company", "valid_from_year", "valid_to_year", "comment")
    list_filter = ("valid_from_year",)
    search_fields = ("company__name", "comment")
    autocomplete_fields = ("company",)
    list_select_related = ("company",)

    @display(description="Logo")
    def logo_thumb(self, obj):
        return image_thumb(obj.image, size=36)


@admin.register(CompanyExternalLink)
class CompanyExternalLinkAdmin(
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
):
    list_display = ("company", "kind", "url")
    list_filter = ("kind",)
    search_fields = ("company__name", "url")
    autocomplete_fields = ("company",)
    list_select_related = ("company",)


@admin.register(Platform)
class PlatformAdmin(
    UpdatedAtOrderingMixin,
    HistoryReadabilityMixin,
    SimpleHistoryAdmin,
    ModelAdmin,
    UnfoldImportExportMixin,
):
    list_display = ("name", "abbreviation", "manufacturer", "release_year", "slug")
    search_fields = ("name", "abbreviation", "slug")
    list_filter = ("manufacturer",)
    prepopulated_fields = {"slug": ("name",)}
    autocomplete_fields = ("manufacturer",)
    list_select_related = ("manufacturer",)


# ----------------------------------------------------------------------
# Rating organizations + age ratings + descripteurs
# ----------------------------------------------------------------------


@admin.register(RatingOrganization)
class RatingOrganizationAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    list_display = ("code", "name", "slug", "website_url")
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}


@admin.register(AgeRating)
class AgeRatingAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    list_display = ("logo_thumb", "organization", "code", "label", "slug")
    list_filter = ("organization",)
    search_fields = ("code", "label", "slug")
    autocomplete_fields = ("organization",)
    list_select_related = ("organization",)
    readonly_fields = ("created_at", "updated_at")

    @display(description="Logo")
    def logo_thumb(self, obj):
        return image_thumb(obj.image, size=36)


@admin.register(ContentDescriptor)
class ContentDescriptorAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    list_display = ("icon_thumb", "organization", "code", "label", "slug")
    list_filter = ("organization",)
    search_fields = ("code", "label", "slug")
    autocomplete_fields = ("organization",)
    list_select_related = ("organization",)
    readonly_fields = ("created_at", "updated_at")

    @display(description="Icône")
    def icon_thumb(self, obj):
        return image_thumb(obj.image, size=36)


# ----------------------------------------------------------------------
# Assets (jeux) + Release assets (jaquettes)
# ----------------------------------------------------------------------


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


@admin.register(Asset)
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


# ----------------------------------------------------------------------
# Game releases
# ----------------------------------------------------------------------


class GameReleaseAdminForm(forms.ModelForm):
    """Ajoute un champ `apply_region_group` non-modèle : sélectionner un groupe
    pré-défini (EU/DACH/Benelux/...) qui REMPLACE la M2M `countries` au save.

    Permet de cocher 'EU' en 1 clic au lieu de 27 cases. Le groupe n'est PAS
    stocké : countries M2M reste source de vérité unique. Si l'admin retoque
    countries après, le préfix joue son rôle de raccourci, point.

    UX :
    - Un script JS (`gamerelease_form.js`) décoche automatiquement `is_worldwide`
      dès qu'un groupe ou un pays est sélectionné, pour éviter les collisions
      `unique_together` côté backend.
    - Le clean() ci-dessous gère le fallback serveur (formulaire sans JS) et
      détecte les collisions précocement pour afficher un message clair.
    """

    apply_region_group = forms.ModelChoiceField(
        queryset=RegionGroup.objects.all(),
        required=False,
        label="Appliquer un groupe (raccourci)",
        help_text=(
            "Si choisi, REMPLACE la liste de countries ci-dessous au save par "
            "celle du groupe. Le champ ne stocke rien, il sert juste de raccourci."
        ),
    )

    class Meta:
        model = GameRelease
        # On expose les champs métiers du modèle ; les champs auto (id,
        # created_at, updated_at, countries_hash) sont volontairement omis.
        fields = (
            "game",
            "platform",
            "edition",
            "is_worldwide",
            "countries",
            "release_date",
            "status",
            "barcode",
        )

    class Media:
        js = ("catalogs/admin/gamerelease_form.js",)

    def clean(self):
        cleaned = super().clean()
        group = cleaned.get("apply_region_group")
        countries = cleaned.get("countries")
        countries_list = list(countries) if countries is not None else []
        is_worldwide = cleaned.get("is_worldwide", False)

        # Sélectionner un groupe OU des pays = automatiquement non-mondial.
        # Évite la collision unique_together quand l'utilisateur oublie de
        # décocher is_worldwide (le JS le fait déjà côté client, ceci est le
        # filet de sécurité pour les soumissions sans JS).
        if group is not None or countries_list:
            cleaned["is_worldwide"] = False
            is_worldwide = False

        # Pré-calcule le hash final pour que le pre_save signal n'écrive pas
        # un hash intermédiaire qui pourrait collisionner.
        if group is not None:
            target_codes = sorted(group.countries.values_list("code", flat=True))
            self.instance._pending_countries_hash = "-".join(target_codes)
        elif countries_list:
            self.instance._pending_countries_hash = "-".join(sorted(c.code for c in countries_list))
        elif is_worldwide:
            self.instance._pending_countries_hash = "WW"

        # Détection précoce de la collision pour un message UX clair (vs un
        # IntegrityError 500 brut au save).
        future_hash = getattr(self.instance, "_pending_countries_hash", None)
        if future_hash is not None and cleaned.get("game") and cleaned.get("platform"):
            qs = GameRelease.objects.filter(
                game=cleaned["game"],
                platform=cleaned["platform"],
                edition=cleaned.get("edition") or "",
                countries_hash=future_hash,
            )
            if self.instance.pk:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                geo_label = "mondiale" if future_hash == "WW" else f"avec {future_hash}"
                raise forms.ValidationError(
                    f"Une release {geo_label} existe déjà pour ce jeu, cette "
                    "plateforme et cette édition. Modifie-la directement, ou "
                    "utilise une édition différente (ex: « Collector »).",
                )

        return cleaned


@admin.register(GameRelease)
class GameReleaseAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    form = GameReleaseAdminForm
    list_display = (
        "game",
        "platform",
        "edition",
        "geography_display",
        "show_status",
        "release_date",
        "barcode",
    )
    list_filter = ("platform", "is_worldwide", "status", "countries__macro_region")
    # `=barcode` (préfixe `=`) = match exact, indexable. Permet de scanner un
    # EAN-13 et trouver instantanément la release sans LIKE '%...%'.
    search_fields = ("=barcode", "game__name", "edition", "countries__code", "countries__name")
    search_help_text = (
        "Scan EAN/UPC pour match exact, ou recherche partielle par jeu/édition/code pays."
    )
    autocomplete_fields = ("game", "platform")
    filter_horizontal = ("countries",)
    inlines = (ReleaseAssetInline,)
    list_select_related = ("game", "platform")
    date_hierarchy = "release_date"
    save_on_top = True
    compressed_fields = True
    warn_unsaved_form = True
    list_per_page = 50
    readonly_fields = ("countries_hash", "created_at", "updated_at")
    actions = ("mark_as_released",)

    def get_queryset(self, request):
        # `geography_display` itère sur countries → sans prefetch, 1 query par
        # ligne. Avec, 1 query agrégée pour TOUS les pays de TOUTES les rows.
        return super().get_queryset(request).prefetch_related("countries")

    fieldsets = (
        ("Identité", {"fields": ("game", "platform", "edition", "barcode")}),
        ("Géographie", {"fields": ("is_worldwide", "countries", "apply_region_group")}),
        ("Sortie", {"fields": ("status", "release_date")}),
        (
            "Métadonnées",
            {"fields": ("countries_hash", "created_at", "updated_at"), "classes": ("collapse",)},
        ),
    )

    def save_related(self, request, form, formsets, change):
        # Le M2M `countries` est sauvé par save_m2m() avant ce hook ; on peut
        # donc l'écraser ici si l'utilisateur a choisi un groupe à appliquer.
        super().save_related(request, form, formsets, change)
        group = form.cleaned_data.get("apply_region_group")
        if group:
            form.instance.countries.set(group.countries.all())

    @display(
        description="Status",
        ordering="status",
        label={
            GameRelease.Status.RELEASED: "success",
            GameRelease.Status.EARLY_ACCESS: "info",
            GameRelease.Status.TBA: "warning",
            GameRelease.Status.CANCELLED: "danger",
        },
    )
    def show_status(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Géographie", ordering="is_worldwide")
    def geography_display(self, obj):
        # Mondial → "🌍 Worldwide". Sinon liste compactée des codes pays. Limite
        # à 6 codes pour ne pas exploser le changelist ; le détail est dans le
        # change form. On itère sur `obj.countries.all()` (pas `.values_list`)
        # pour bénéficier du prefetch_related défini dans get_queryset.
        if obj.is_worldwide:
            return "🌍 Worldwide"
        codes = [c.code for c in obj.countries.all()]
        if not codes:
            return "—"
        if len(codes) > 7:
            return ", ".join(codes[:6]) + " …"
        return ", ".join(codes)

    @admin.action(description="Marquer comme « Released »")
    def mark_as_released(self, request, queryset):
        updated = queryset.update(status=GameRelease.Status.RELEASED)
        self.message_user(request, f"{updated} release(s) mise(s) à jour.", level=messages.SUCCESS)


# ----------------------------------------------------------------------
# Géographie : Country + RegionGroup
# ----------------------------------------------------------------------


@admin.register(Country)
class CountryAdmin(UpdatedAtOrderingMixin, ModelAdmin, UnfoldImportExportMixin):
    list_display = ("flag_thumb", "code", "name", "macro_region", "slug")
    list_filter = ("macro_region",)
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}

    @display(description="Drapeau")
    def flag_thumb(self, obj):
        return image_thumb(obj.flag, size=32)


@admin.register(RegionGroup)
class RegionGroupAdmin(UpdatedAtOrderingMixin, ModelAdmin, UnfoldImportExportMixin):
    list_display = ("flag_thumb", "slug", "name", "countries_count", "has_flag")
    search_fields = ("slug", "name")
    filter_horizontal = ("countries",)
    readonly_fields = ("countries_hash",)

    @display(description="Drapeau")
    def flag_thumb(self, obj):
        return image_thumb(obj.flag, size=32)

    @display(description="# Pays", ordering="countries__count")
    def countries_count(self, obj):
        return obj.countries.count()

    @display(description="Flag?", boolean=True)
    def has_flag(self, obj):
        return bool(obj.flag)


@admin.register(ReleaseAsset)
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


# ----------------------------------------------------------------------
# Game alternative names (noms alternatifs : original, localisés, alias)
# ----------------------------------------------------------------------


@admin.register(GameAlternativeName)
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
