from simple_history.admin import SimpleHistoryAdmin
from unfold.admin import ModelAdmin
from unfold.decorators import display

from core.admin.history import HistoryReadabilityMixin
from core.admin.mixins import UnfoldImportExportMixin, UpdatedAtOrderingMixin
from core.admin.widgets import image_thumb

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


class GenreAdmin(_SluggedTaxonomyAdmin):
    pass


class FranchiseAdmin(_SluggedTaxonomyAdmin):
    pass


class TagAdmin(_SluggedTaxonomyAdmin):
    pass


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


class RatingOrganizationAdmin(
    UpdatedAtOrderingMixin, HistoryReadabilityMixin, SimpleHistoryAdmin, ModelAdmin
):
    list_display = ("code", "name", "slug", "website_url")
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}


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
# Géographie : Country + RegionGroup
# ----------------------------------------------------------------------


class CountryAdmin(UpdatedAtOrderingMixin, ModelAdmin, UnfoldImportExportMixin):
    list_display = ("flag_thumb", "code", "name", "macro_region", "slug")
    list_filter = ("macro_region",)
    search_fields = ("code", "name", "slug")
    prepopulated_fields = {"slug": ("code",)}

    @display(description="Drapeau")
    def flag_thumb(self, obj):
        return image_thumb(obj.flag, size=32)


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
