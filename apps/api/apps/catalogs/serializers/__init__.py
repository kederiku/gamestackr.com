"""Serializers catalogs, organisés par domaine.

Package éclaté depuis l'ancien `serializers.py` monolithique (~820 lignes) :
- `_common`   : helpers partagés (`_absolute`, `AbsoluteFileURLField`,
                `_ImageAssetVariantsMixin`)
- `taxonomy`  : genres, franchises, tags, pays, plateformes, ratings, regions
- `company`   : studios/éditeurs + imbrication Game+rôle
- `game`      : assets, releases, list/detail, barcode

Ce `__init__` ré-exporte tous les noms publics : les imports historiques
(`from catalogs.serializers import X`) continuent de fonctionner à l'identique,
et le schéma OpenAPI (component_name) reste inchangé.
"""

from ._common import (
    AbsoluteFileURLField,
    CountryMiniSerializer,
    _absolute,
    _ImageAssetVariantsMixin,
)
from .company import (
    CompanyDetailSerializer,
    CompanyEventSerializer,
    CompanyExternalLinkSerializer,
    CompanyLogoHistorySerializer,
    CompanyMiniSerializer,
    CompanyNameHistorySerializer,
    CompanySerializer,
    GameCompanyNestedSerializer,
)
from .game import (
    GAME_LIST_PREFETCH,
    AssetSerializer,
    GameAgeRatingNestedSerializer,
    GameAlternativeNameSerializer,
    GameDetailSerializer,
    GameExternalLinkSerializer,
    GameListSerializer,
    GameMiniSerializer,
    GameReleaseByBarcodeSerializer,
    GameReleaseNestedSerializer,
    ReleaseAssetSerializer,
    game_list_prefetch,
)
from .taxonomy import (
    AgeRatingDetailSerializer,
    AgeRatingSerializer,
    ContentDescriptorSerializer,
    CountrySerializer,
    FranchiseDetailSerializer,
    FranchiseSerializer,
    GenreDetailSerializer,
    GenreSerializer,
    PlatformDetailSerializer,
    PlatformMiniSerializer,
    PlatformSerializer,
    RatingOrganizationMiniSerializer,
    RatingOrganizationSerializer,
    RegionGroupMiniSerializer,
    RegionGroupSerializer,
    TagDetailSerializer,
    TagSerializer,
)

__all__ = [
    "GAME_LIST_PREFETCH",
    "AbsoluteFileURLField",
    "AgeRatingDetailSerializer",
    "AgeRatingSerializer",
    "AssetSerializer",
    "CompanyDetailSerializer",
    "CompanyEventSerializer",
    "CompanyExternalLinkSerializer",
    "CompanyLogoHistorySerializer",
    "CompanyMiniSerializer",
    "CompanyNameHistorySerializer",
    "CompanySerializer",
    "ContentDescriptorSerializer",
    "CountryMiniSerializer",
    "CountrySerializer",
    "FranchiseDetailSerializer",
    "FranchiseSerializer",
    "GameAgeRatingNestedSerializer",
    "GameAlternativeNameSerializer",
    "GameCompanyNestedSerializer",
    "GameDetailSerializer",
    "GameExternalLinkSerializer",
    "GameListSerializer",
    "GameMiniSerializer",
    "GameReleaseByBarcodeSerializer",
    "GameReleaseNestedSerializer",
    "GenreDetailSerializer",
    "GenreSerializer",
    "PlatformDetailSerializer",
    "PlatformMiniSerializer",
    "PlatformSerializer",
    "RatingOrganizationMiniSerializer",
    "RatingOrganizationSerializer",
    "RegionGroupMiniSerializer",
    "RegionGroupSerializer",
    "ReleaseAssetSerializer",
    "TagDetailSerializer",
    "TagSerializer",
    "_ImageAssetVariantsMixin",
    "_absolute",
    "game_list_prefetch",
]
