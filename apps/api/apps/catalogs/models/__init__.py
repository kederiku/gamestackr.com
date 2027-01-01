"""Modèles du catalogue et points d'entrée permanents des migrations Django.

Les fonctions upload_to doivent être définies ici avant le chargement des champs.
MigrationWriter sérialise leur module de définition, même en cas de réexport.
"""

import uuid
from pathlib import Path

import structlog
from django.utils.text import slugify

from ..constants import ASSET_BUCKET_WIDTH  # ré-exporté : cf. tests/imports historiques
from ..storage import OverwriteStorage

logger = structlog.get_logger(__name__)

asset_storage = OverwriteStorage()


def _bucket_label(game_id: int) -> str:
    start = (game_id // ASSET_BUCKET_WIDTH) * ASSET_BUCKET_WIDTH
    end = start + ASSET_BUCKET_WIDTH - 1
    return f"{start:05d}-{end:05d}"


# Hardening filename : on n'accepte que des extensions image/svg connues.
# Le filename d'origine est déjà entièrement réécrit par les upload_to (le user
# ne contrôle que l'extension), mais sans whitelist un attaquant pourrait
# produire un fichier `prefix-code.exe` ou `.html` qu'un serveur mal configuré
# servirait de manière inattendue. Whitelist + fallback sur l'extension par
# défaut pour les extensions non reconnues.
_RASTER_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "avif", "gif"}
_ALL_IMAGE_EXTENSIONS = _RASTER_EXTENSIONS | {"svg"}


def _safe_ext(filename: str, *, default: str, allowed: frozenset[str] | set[str]) -> str:
    """Retourne une extension safe pour le storage : whitelist + fallback.

    Le `Path(filename).suffix` ne sort que la dernière (ex: `evil.php.svg` →
    `.svg`), mais on durcit en plus avec `isalnum()` (rejette les caractères
    spéciaux) et la whitelist applicative.
    """
    ext = Path(filename).suffix.lstrip(".").lower()
    if not ext or not ext.isalnum() or ext not in allowed:
        return default
    return ext


def asset_upload_to(instance: "Asset", filename: str) -> str:
    """Path callable : games/<bucket>/<game_id>/<type>_<order>.<ext>."""
    ext = _safe_ext(filename, default="png", allowed=_RASTER_EXTENSIONS)
    return f"games/{_bucket_label(instance.game_id)}/{instance.game_id}/{instance.type.lower()}_{instance.order}.{ext}"


def country_flag_upload_to(instance: "Country", filename: str) -> str:
    ext = _safe_ext(filename, default="svg", allowed=_ALL_IMAGE_EXTENSIONS)
    return f"countries/flags/{instance.code.lower()}.{ext}"


def _company_logo_upload_to(instance: "Company", filename: str) -> str:
    """Path callable pour les logos de studio : companies/logos/<slug>.<ext>.

    Path stable basé sur slug (cf. country_flag_upload_to qui utilise `code`).
    Combiné avec OverwriteStorage côté Storage, un rename de slug réécrira
    simplement le fichier au prochain save() via admin."""
    ext = _safe_ext(filename, default="png", allowed=_ALL_IMAGE_EXTENSIONS)
    return f"companies/logos/{instance.slug}.{ext}"


def _company_logo_history_upload_to(instance: "CompanyLogoHistory", filename: str) -> str:
    """Path versionné pour les logos historiques :
    companies/logos/history/<slug>-<from_year|id|draft-uuid>.<ext>.

    Suffixe `valid_from_year` quand renseigné (cas nominal — ex: "-2014"), sinon
    fallback sur l'id (post-save). Si NI année NI pk (création d'un brouillon vide
    avant le 1er save), on suffixe un uuid4 court : sinon plusieurs brouillons
    écriraient tous sur `<slug>-draft.<ext>` et OverwriteStorage les écraserait
    entre eux (collision K2). Séparé du logo courant pour que OverwriteStorage
    n'écrase pas les versions historiques. Chaque version persiste physiquement."""
    ext = _safe_ext(filename, default="png", allowed=_ALL_IMAGE_EXTENSIONS)
    suffix = instance.valid_from_year or instance.pk or f"draft-{uuid.uuid4().hex[:8]}"
    return f"companies/logos/history/{instance.company.slug}-{suffix}.{ext}"


def region_group_flag_upload_to(instance: "RegionGroup", filename: str) -> str:
    ext = _safe_ext(filename, default="svg", allowed=_ALL_IMAGE_EXTENSIONS)
    return f"region_groups/flags/{instance.slug}.{ext}"


def release_asset_upload_to(instance: "ReleaseAsset", filename: str) -> str:
    """Path callable pour les jaquettes : releases/<bucket>/<game_id>/release_<release_id>/<type>_<order>.<ext>.

    Sharding par game_id (cohérent avec asset_upload_to) → on regroupe tous les
    médias d'un jeu (assets + covers de toutes ses releases) sous un même bucket.
    """
    ext = _safe_ext(filename, default="png", allowed=_RASTER_EXTENSIONS)
    game_id = instance.release.game_id
    return (
        f"releases/{_bucket_label(game_id)}/{game_id}/"
        f"release_{instance.release_id}/{instance.type.lower()}_{instance.order}.{ext}"
    )


def _age_rating_image_path(instance: "AgeRating", filename: str) -> str:
    ext = _safe_ext(filename, default="png", allowed=_ALL_IMAGE_EXTENSIONS)
    org_slug = instance.organization.code.lower() if instance.organization_id else "unknown"
    return f"age_ratings/{org_slug}-{slugify(instance.code)}.{ext}"


def _content_descriptor_image_path(instance: "ContentDescriptor", filename: str) -> str:
    ext = _safe_ext(filename, default="png", allowed=_ALL_IMAGE_EXTENSIONS)
    org_slug = instance.organization.code.lower() if instance.organization_id else "unknown"
    return f"content_descriptors/{org_slug}-{instance.code}.{ext}"


# Liste partagée : timestamps auto-mutés à exclure de toutes les Historical*
# tables (sinon chaque save() crée une version où seul updated_at change).
_HISTORY_EXCLUDED_TIMESTAMPS = ["created_at", "updated_at"]


# Les domaines peuvent maintenant lier les chemins et le stockage à leurs champs.
from .company import (  # noqa: E402
    Company,
    CompanyEvent,
    CompanyExternalLink,
    CompanyLogoHistory,
    CompanyNameHistory,
)
from .game import (  # noqa: E402
    Game,
    GameAgeRating,
    GameAlternativeName,
    GameCompany,
    GameExternalLink,
    GameQuerySet,
)
from .media import Asset, AssetVariantStatus, ReleaseAsset, _AbstractImageAsset  # noqa: E402
from .release import GameRelease  # noqa: E402
from .taxonomy import (  # noqa: E402
    AgeRating,
    ContentDescriptor,
    Country,
    Franchise,
    Genre,
    Platform,
    RatingOrganization,
    RegionGroup,
    Tag,
)


def _public_history(model):
    # Pour un modèle en sous-module, django-simple-history renseigne « catalogs »
    # comme module de la classe générée. Préserver son chemin Python sérialisable.
    historical = model.history.model
    historical.__module__ = __name__
    return historical


HistoricalAgeRating = _public_history(AgeRating)
HistoricalAsset = _public_history(Asset)
HistoricalCompany = _public_history(Company)
HistoricalCompanyEvent = _public_history(CompanyEvent)
HistoricalCompanyExternalLink = _public_history(CompanyExternalLink)
HistoricalContentDescriptor = _public_history(ContentDescriptor)
HistoricalFranchise = _public_history(Franchise)
HistoricalGame = _public_history(Game)
HistoricalGameAlternativeName = _public_history(GameAlternativeName)
HistoricalGameExternalLink = _public_history(GameExternalLink)
HistoricalGameRelease = _public_history(GameRelease)
HistoricalGenre = _public_history(Genre)
HistoricalPlatform = _public_history(Platform)
HistoricalRatingOrganization = _public_history(RatingOrganization)
HistoricalReleaseAsset = _public_history(ReleaseAsset)
HistoricalTag = _public_history(Tag)

__all__ = [
    "ASSET_BUCKET_WIDTH",
    "AgeRating",
    "Asset",
    "AssetVariantStatus",
    "Company",
    "CompanyEvent",
    "CompanyExternalLink",
    "CompanyLogoHistory",
    "CompanyNameHistory",
    "ContentDescriptor",
    "Country",
    "Franchise",
    "Game",
    "GameAgeRating",
    "GameAlternativeName",
    "GameCompany",
    "GameExternalLink",
    "GameQuerySet",
    "GameRelease",
    "Genre",
    "HistoricalAgeRating",
    "HistoricalAsset",
    "HistoricalCompany",
    "HistoricalCompanyEvent",
    "HistoricalCompanyExternalLink",
    "HistoricalContentDescriptor",
    "HistoricalFranchise",
    "HistoricalGame",
    "HistoricalGameAlternativeName",
    "HistoricalGameExternalLink",
    "HistoricalGameRelease",
    "HistoricalGenre",
    "HistoricalPlatform",
    "HistoricalRatingOrganization",
    "HistoricalReleaseAsset",
    "HistoricalTag",
    "OverwriteStorage",
    "Platform",
    "RatingOrganization",
    "RegionGroup",
    "ReleaseAsset",
    "Tag",
    "_AbstractImageAsset",
    "_age_rating_image_path",
    "_company_logo_history_upload_to",
    "_company_logo_upload_to",
    "_content_descriptor_image_path",
    "asset_storage",
    "asset_upload_to",
    "country_flag_upload_to",
    "region_group_flag_upload_to",
    "release_asset_upload_to",
]
