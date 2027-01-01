from django.db import models
from django.utils.text import slugify
from simple_history.models import HistoricalRecords

from core.models import SluggedModel, TimeStampedModel

from ..validators import validate_image_or_svg
from . import (
    _HISTORY_EXCLUDED_TIMESTAMPS,
    _age_rating_image_path,
    _content_descriptor_image_path,
    country_flag_upload_to,
    region_group_flag_upload_to,
)
from .company import Company


class Genre(SluggedModel):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)


class Franchise(SluggedModel):
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)


class Tag(SluggedModel):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)


class Platform(SluggedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    abbreviation = models.CharField(max_length=16, blank=True)
    manufacturer = models.ForeignKey(
        Company,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="platforms",
    )
    # Année de la première sortie commerciale mondiale. Sert au tri intra-
    # constructeur dans le filtre browse (PS5 avant PS4 avant PS3...). Null
    # pour les plateformes "perpétuelles" type PC.
    release_year = models.PositiveSmallIntegerField(null=True, blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)


class RatingOrganization(TimeStampedModel):
    """Organisme de classification des jeux (PEGI, ESRB, USK, CERO, ACB...).

    Ancien `_RatingOrganization` enum hardcodé — désormais une vraie table
    pour permettre à l'admin d'ajouter de nouveaux organismes sans
    modifier le code (ACB Australie, GRAC Corée, ClassInd Brésil, etc.).

    Le `code` est utilisé comme identifiant compact dans l'UI (badges
    "PEGI 18"), `name` pour les tooltips/longs labels, `slug` pour les
    URLs futures.
    """

    code = models.CharField(
        max_length=8,
        unique=True,
        help_text="Identifiant court de l'organisme (PEGI, ESRB, USK, CERO, ACB...)",
    )
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=20, unique=True, blank=True)
    description = models.TextField(blank=True)
    website_url = models.URLField(max_length=500, blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("code",)

    def __str__(self) -> str:
        return self.code

    def save(self, *args, **kwargs):
        # Normalisation : code toujours en MAJ (PEGI), slug en min depuis code.
        self.code = self.code.upper()
        if not self.slug:
            self.slug = self.code.lower()
        super().save(*args, **kwargs)


class AgeRating(TimeStampedModel):
    """Référence : un rating (PEGI 18, ESRB Mature, USK 16, CERO Z) avec son logo officiel.

    Pré-remplie via seed_catalog. Le logo est stocké UNE fois ici, pas dupliqué sur chaque jeu.
    """

    organization = models.ForeignKey(
        RatingOrganization,
        on_delete=models.PROTECT,
        related_name="age_ratings",
    )
    code = models.CharField(max_length=20)
    label = models.CharField(max_length=80)
    slug = models.SlugField(max_length=40, unique=True, blank=True)
    description = models.TextField(blank=True)
    # FileField (vs ImageField) car on accepte aussi le SVG, que Pillow ne sait
    # pas valider. Le validator custom prend le relais : Pillow.verify() pour
    # les rasters, sniff `<svg>` pour les vectoriels.
    image = models.FileField(
        upload_to=_age_rating_image_path,
        blank=True,
        validators=[validate_image_or_svg],
    )
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("organization__code", "code")
        constraints = (
            models.UniqueConstraint(
                fields=("organization", "code"),
                name="unique_age_rating_org_code",
            ),
        )

    def __str__(self) -> str:
        return self.label or f"{self.organization.code} {self.code}"

    def save(self, *args, **kwargs):
        if not self.slug and self.organization_id:
            self.slug = f"{self.organization.code.lower()}-{slugify(self.code)}"
        super().save(*args, **kwargs)


class ContentDescriptor(TimeStampedModel):
    """Référence : un descripteur de contenu (PEGI violence, ESRB blood, ...) avec icône."""

    organization = models.ForeignKey(
        RatingOrganization,
        on_delete=models.PROTECT,
        related_name="content_descriptors",
    )
    code = models.SlugField(max_length=40)
    label = models.CharField(max_length=120)
    slug = models.SlugField(max_length=60, unique=True, blank=True)
    description = models.TextField(blank=True)
    # Cf. AgeRating.image : FileField + validator pour autoriser les SVG.
    image = models.FileField(
        upload_to=_content_descriptor_image_path,
        blank=True,
        validators=[validate_image_or_svg],
    )
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("organization__code", "code")
        constraints = (
            models.UniqueConstraint(
                fields=("organization", "code"),
                name="unique_content_descriptor_org_code",
            ),
        )

    def __str__(self) -> str:
        return f"{self.organization.code} — {self.label}"

    def save(self, *args, **kwargs):
        if not self.slug and self.organization_id:
            self.slug = f"{self.organization.code.lower()}-{self.code}"
        super().save(*args, **kwargs)


class Country(TimeStampedModel):
    """Pays ISO 3166-1 alpha-2. Utilisé pour granulariser les GameRelease.

    Une release peut cibler 1 pays (Pologne), N pays (DACH = DE+AT+CH), ou être
    mondiale (`is_worldwide` sur GameRelease, countries vide).
    """

    class MacroRegion(models.TextChoices):
        # Les valeurs (EUROPE, NORTH_AMERICA, ...) restent en anglais car elles
        # sont utilisées comme clés stables (filtres API, querystring, fixtures).
        # Seuls les labels d'affichage (admin, formulaire) sont en français.
        EUROPE = "EUROPE", "Europe"
        NORTH_AMERICA = "NORTH_AMERICA", "Amérique du Nord"
        SOUTH_AMERICA = "SOUTH_AMERICA", "Amérique du Sud"
        ASIA = "ASIA", "Asie"
        OCEANIA = "OCEANIA", "Océanie"
        AFRICA = "AFRICA", "Afrique"
        MIDDLE_EAST = "MIDDLE_EAST", "Moyen-Orient"

    code = models.CharField(max_length=2, unique=True, help_text="ISO 3166-1 alpha-2 (PL, DE...)")
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=10, unique=True, blank=True)
    macro_region = models.CharField(max_length=20, choices=MacroRegion.choices)
    # FileField (pas ImageField) pour autoriser les SVG en plus des rasters.
    # Cf. AgeRating.image pour le pattern. Validator sniff la signature SVG.
    flag = models.FileField(
        upload_to=country_flag_upload_to,
        blank=True,
        validators=[validate_image_or_svg],
    )

    class Meta:
        ordering = ("name",)
        verbose_name_plural = "countries"
        indexes = (models.Index(fields=["macro_region"]),)

    def __str__(self) -> str:
        return f"{self.code} — {self.name}"

    def save(self, *args, **kwargs):
        # Normalisation : code toujours en MAJ, slug toujours en min.
        self.code = self.code.upper()
        if not self.slug:
            self.slug = self.code.lower()
        super().save(*args, **kwargs)


class RegionGroup(TimeStampedModel):
    """Groupes de distribution courants : EU, DACH, Benelux, Nordic, NA, ANZ, ...

    Pas une FK sur GameRelease (countries M2M reste source de vérité unique).
    Sert à :
    1. Présélectionner rapidement les countries dans l'admin / le seed.
    2. Afficher un drapeau de groupe (ex: 🇪🇺) au lieu de N drapeaux individuels
       quand l'ensemble des countries d'une release matche exactement le groupe.

    Le matching utilise `countries_hash` (codes triés joints par '-'), recalculé
    via signal m2m_changed comme pour GameRelease.
    """

    slug = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=120)
    countries = models.ManyToManyField(Country, related_name="region_groups", blank=True)
    countries_hash = models.CharField(
        max_length=255,
        blank=True,
        default="",
        db_index=True,
        help_text="Codes pays triés joints par '-'. Recalculé via signal pour matching O(1).",
    )
    # Cf. Country.flag — FileField + validator pour autoriser les SVG (drapeau
    # de l'UE, etc.) en plus des PNG/JPEG.
    flag = models.FileField(
        upload_to=region_group_flag_upload_to,
        blank=True,
        validators=[validate_image_or_svg],
        help_text=(
            "Drapeau dédié du groupe (ex: 🇪🇺 pour EU). Si rempli, le frontend "
            "l'affiche au lieu des drapeaux pays individuels. Si vide, fallback "
            "sur les drapeaux des countries."
        ),
    )

    class Meta:
        ordering = ("name",)

    def __str__(self) -> str:
        return self.name

    def compute_countries_hash(self) -> str:
        if self.pk:
            codes = sorted(self.countries.values_list("code", flat=True))
            return "-".join(codes)
        return ""
