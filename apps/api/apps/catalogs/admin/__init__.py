"""Administration du catalogue. Conserver les imports publics et l'ordre du registre Django."""

from django.contrib import admin

from .. import models
from .company import (
    CompanyAdmin,
    CompanyAdminForm,
    CompanyEventAdmin,
    CompanyEventInline,
    CompanyExternalLinkAdmin,
    CompanyExternalLinkInline,
    CompanyLogoHistoryAdmin,
    CompanyLogoHistoryInline,
    CompanyNameHistoryAdmin,
    CompanyNameHistoryInline,
)
from .game import (
    AssetInline,
    GameAdmin,
    GameAgeRatingInline,
    GameAlternativeNameAdmin,
    GameAlternativeNameInline,
    GameCompanyInline,
    GameExternalLinkInline,
    GameReleaseInline,
)
from .media import (
    VARIANTS_STATUS_LABELS,
    AssetAdmin,
    ReleaseAssetAdmin,
    VariantsStatusFilter,
    _mark_for_regeneration,
)
from .release import GameReleaseAdmin, GameReleaseAdminForm, ReleaseAssetInline
from .taxonomy import (
    AgeRatingAdmin,
    ContentDescriptorAdmin,
    CountryAdmin,
    FranchiseAdmin,
    GenreAdmin,
    PlatformAdmin,
    RatingOrganizationAdmin,
    RegionGroupAdmin,
    TagAdmin,
    _SluggedTaxonomyAdmin,
)

__all__ = [
    "VARIANTS_STATUS_LABELS",
    "AgeRatingAdmin",
    "AssetAdmin",
    "AssetInline",
    "CompanyAdmin",
    "CompanyAdminForm",
    "CompanyEventAdmin",
    "CompanyEventInline",
    "CompanyExternalLinkAdmin",
    "CompanyExternalLinkInline",
    "CompanyLogoHistoryAdmin",
    "CompanyLogoHistoryInline",
    "CompanyNameHistoryAdmin",
    "CompanyNameHistoryInline",
    "ContentDescriptorAdmin",
    "CountryAdmin",
    "FranchiseAdmin",
    "GameAdmin",
    "GameAgeRatingInline",
    "GameAlternativeNameAdmin",
    "GameAlternativeNameInline",
    "GameCompanyInline",
    "GameExternalLinkInline",
    "GameReleaseAdmin",
    "GameReleaseAdminForm",
    "GameReleaseInline",
    "GenreAdmin",
    "PlatformAdmin",
    "RatingOrganizationAdmin",
    "RegionGroupAdmin",
    "ReleaseAssetAdmin",
    "ReleaseAssetInline",
    "TagAdmin",
    "VariantsStatusFilter",
    "_SluggedTaxonomyAdmin",
    "_mark_for_regeneration",
]

# `admin.site` est un singleton — set ici, propagé partout. "—" plutôt que "-"
# est plus joli typographiquement pour les FK / fields nullables.
admin.site.empty_value_display = "—"

admin.site.register(models.Game, GameAdmin)
admin.site.register(models.Genre, GenreAdmin)
admin.site.register(models.Franchise, FranchiseAdmin)
admin.site.register(models.Tag, TagAdmin)
admin.site.register(models.Company, CompanyAdmin)
admin.site.register(models.CompanyEvent, CompanyEventAdmin)
admin.site.register(models.CompanyNameHistory, CompanyNameHistoryAdmin)
admin.site.register(models.CompanyLogoHistory, CompanyLogoHistoryAdmin)
admin.site.register(models.CompanyExternalLink, CompanyExternalLinkAdmin)
admin.site.register(models.Platform, PlatformAdmin)
admin.site.register(models.RatingOrganization, RatingOrganizationAdmin)
admin.site.register(models.AgeRating, AgeRatingAdmin)
admin.site.register(models.ContentDescriptor, ContentDescriptorAdmin)
admin.site.register(models.Asset, AssetAdmin)
admin.site.register(models.GameRelease, GameReleaseAdmin)
admin.site.register(models.Country, CountryAdmin)
admin.site.register(models.RegionGroup, RegionGroupAdmin)
admin.site.register(models.ReleaseAsset, ReleaseAssetAdmin)
admin.site.register(models.GameAlternativeName, GameAlternativeNameAdmin)
