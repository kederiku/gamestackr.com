from django import forms
from django.contrib import admin, messages
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

from core.admin.mixins import UpdatedAtOrderingMixin
from core.admin.widgets import image_thumb

from .admin_filters import HasAssetsFilter, HasReleasesFilter, MissingDescriptionFilter
from .models import (
    AgeRating,
    Asset,
    AssetVariantStatus,
    Company,
    ContentDescriptor,
    Country,
    Franchise,
    Game,
    GameAgeRating,
    GameCompany,
    GameRelease,
    Genre,
    Platform,
    RatingOrganization,
    RegionGroup,
    ReleaseAsset,
    Tag,
)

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


class AssetInline(TabularInline):
    model = Asset
    extra = 1
    fields = ("type", "image", "alt_text", "order", "variants_status")
    readonly_fields = ("variants_status",)
    show_change_link = True  # accès au change form pour gérer width/height/blurhash


class GameCompanyInline(TabularInline):
    model = GameCompany
    extra = 1
    autocomplete_fields = ("company",)
    fields = ("role", "company")


class GameReleaseInline(TabularInline):
    model = GameRelease
    extra = 1
    autocomplete_fields = ("platform",)
    fields = ("platform", "edition", "is_worldwide", "release_date", "status", "barcode")
    show_change_link = True


class GameAgeRatingInline(TabularInline):
    model = GameAgeRating
    extra = 1
    autocomplete_fields = ("age_rating",)
    filter_horizontal = ("descriptors",)
    fields = ("age_rating", "descriptors")


class ReleaseAssetInline(TabularInline):
    model = ReleaseAsset
    extra = 1
    fields = ("type", "image", "alt_text", "order", "variants_status")
    readonly_fields = ("variants_status",)
    show_change_link = True


# ----------------------------------------------------------------------
# Game
# ----------------------------------------------------------------------


@admin.register(Game)
class GameAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    list_display = ("name", "slug", "category", "show_status", "first_release_year", "updated_at")
    search_fields = ("name", "slug")
    # `RelatedOnlyFieldListFilter` n'affiche que les valeurs effectivement
    # liées à un Game, donc le sidebar scale avec l'usage et non avec la
    # taille des tables (utile pour `tags` qui peut grandir).
    list_filter = (
        "category",
        "status",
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
    inlines = (AssetInline, GameCompanyInline, GameReleaseInline, GameAgeRatingInline)
    readonly_fields = ("created_at", "updated_at")
    save_on_top = True
    list_per_page = 50
    list_select_related = ("parent_game",)
    actions = ("regenerate_all_variants",)
    fieldsets = (
        ("Identité", {"fields": ("name", "slug", "category", "status", "first_release_year")}),
        ("Description", {"fields": ("description",)}),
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


class _SluggedTaxonomyAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    """Base partagée pour les taxonomies simples (Genre, Franchise, Tag, Company).

    Toutes ces tables ont le même pattern admin : `name` + `slug` auto-rempli.
    Évite de copier-coller 5 classes ModelAdmin identiques."""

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


@admin.register(Company)
class CompanyAdmin(_SluggedTaxonomyAdmin):
    pass


@admin.register(Platform)
class PlatformAdmin(UpdatedAtOrderingMixin, ModelAdmin):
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
class RatingOrganizationAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    list_display = ("code", "name", "slug", "website_url")
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}


@admin.register(AgeRating)
class AgeRatingAdmin(UpdatedAtOrderingMixin, ModelAdmin):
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
class ContentDescriptorAdmin(UpdatedAtOrderingMixin, ModelAdmin):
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
class AssetAdmin(UpdatedAtOrderingMixin, ModelAdmin):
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

    @display(description="Aperçu")
    def thumb(self, obj):
        return image_thumb(obj.image, size=48)

    @display(description="Variantes", ordering="variants_status", label=VARIANTS_STATUS_LABELS)
    def show_variants_status(self, obj):
        return obj.variants_status, obj.get_variants_status_display()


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
class GameReleaseAdmin(UpdatedAtOrderingMixin, ModelAdmin):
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
    search_fields = ("game__name", "barcode", "edition", "countries__code", "countries__name")
    autocomplete_fields = ("game", "platform")
    filter_horizontal = ("countries",)
    inlines = (ReleaseAssetInline,)
    list_select_related = ("game", "platform")
    date_hierarchy = "release_date"
    save_on_top = True
    list_per_page = 50
    readonly_fields = ("countries_hash", "created_at", "updated_at")
    actions = ("mark_as_released",)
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
        # change form.
        if obj.is_worldwide:
            return "🌍 Worldwide"
        codes = list(obj.countries.values_list("code", flat=True)[:7])
        if not codes:
            return "—"
        if len(codes) == 7:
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
class CountryAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    list_display = ("flag_thumb", "code", "name", "macro_region", "slug")
    list_filter = ("macro_region",)
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}

    @display(description="Drapeau")
    def flag_thumb(self, obj):
        return image_thumb(obj.flag, size=32)


@admin.register(RegionGroup)
class RegionGroupAdmin(UpdatedAtOrderingMixin, ModelAdmin):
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
class ReleaseAssetAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    list_display = (
        "thumb",
        "release",
        "type",
        "order",
        "show_variants_status",
        "updated_at",
    )
    list_filter = ("type", VariantsStatusFilter)
    search_fields = ("release__game__name", "release__barcode")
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

    @display(description="Aperçu")
    def thumb(self, obj):
        return image_thumb(obj.image, size=48)

    @display(description="Variantes", ordering="variants_status", label=VARIANTS_STATUS_LABELS)
    def show_variants_status(self, obj):
        return obj.variants_status, obj.get_variants_status_display()
