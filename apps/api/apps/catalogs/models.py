import uuid
from pathlib import Path

import structlog
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone
from django.utils.text import slugify
from PIL import Image as PILImage
from simple_history.models import HistoricalRecords

from . import image_processing
from .constants import ASSET_BUCKET_WIDTH  # ré-exporté : cf. tests/imports historiques
from .storage import OverwriteStorage
from .validators import validate_image_or_svg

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


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class _SluggedModel(TimeStampedModel):
    """Base abstraite pour les modèles à clef métier slug auto-générée.

    **Slug stable, jamais régénéré sur rename** : le slug est posé une seule fois
    à la création (si vide), puis figé. Renommer un Game ("Witcher 3" → "Witcher III")
    ne change pas le slug — c'est volontaire pour préserver les URLs publiques
    (SEO + bookmarks). Pour forcer un nouveau slug, le mettre à `""` avant save()
    ou le réécrire manuellement.
    """

    name: models.CharField
    slug: models.SlugField

    class Meta:
        abstract = True

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)


# Tuple partagé : timestamps auto-mutés à exclure de toutes les Historical*
# tables (sinon chaque save() crée une version où seul updated_at change).
_HISTORY_EXCLUDED_TIMESTAMPS = ["created_at", "updated_at"]


class Genre(_SluggedModel):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)


class Franchise(_SluggedModel):
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)


class Tag(_SluggedModel):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)


class Company(_SluggedModel):
    """Studio ou éditeur. Une même Company peut être DEVELOPER sur un jeu et PUBLISHER sur un autre.

    Fiche détaillée : pays HQ, années de fondation/fermeture, statut, parent
    (maison mère ou groupe), logo. La timeline éditoriale d'événements est
    portée par CompanyEvent, les anciens noms par CompanyNameHistory, les
    liens externes par CompanyExternalLink.
    """

    class Status(models.TextChoices):
        # Valeurs anglais (clés stables fixtures / API), labels FR.
        ACTIVE = "ACTIVE", "Actif"
        CLOSED = "CLOSED", "Fermé"
        ACQUIRED = "ACQUIRED", "Acquis"  # Racheté, existe encore en filiale
        MERGED = "MERGED", "Fusionné"
        DEFUNCT = "DEFUNCT", "Disparu"

    class ParentRelation(models.TextChoices):
        OWNED_BY = "OWNED_BY", "Propriété de"
        SUBSIDIARY_OF = "SUBSIDIARY_OF", "Filiale de"
        ACQUIRED_BY = "ACQUIRED_BY", "Racheté par"
        DIVISION_OF = "DIVISION_OF", "Division de"
        PUBLISHED_BY = "PUBLISHED_BY", "Édité par"

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)
    # Pays du siège (HQ). Un seul pays — les studios multi-pays sont
    # modélisés via parent/children (Ubisoft Group → Ubisoft Montréal).
    country = models.ForeignKey(
        "Country",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="companies",
    )
    # Années plutôt que dates complètes : les sources publiques donnent
    # souvent juste l'année, et un PositiveSmallInt suffit à 2155.
    founded_year = models.PositiveSmallIntegerField(null=True, blank=True)
    closed_year = models.PositiveSmallIntegerField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
    )
    # Maison mère / groupe. FK self : un studio a au plus 1 parent à un
    # instant T. Les changements de parent dans le temps sont historisés
    # via CompanyEvent (kind=ACQUIRED, related_company=nouveau_parent).
    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="children",
    )
    parent_relation = models.CharField(
        max_length=20,
        choices=ParentRelation.choices,
        blank=True,
        default="",
    )
    # Logo upload manuel via admin. Pas de fallback automatique IGDB
    # (license incertaine). Si vide → placeholder initiale au front.
    # `storage=asset_storage` (OverwriteStorage) : un re-upload écrase
    # silencieusement le fichier existant — sans ça, Django ajoute un
    # suffixe random et le path n'est plus prévisible. Pour préserver
    # l'ancien logo dans la frise "Évolution du logo", l'admin doit
    # d'abord poser une entrée CompanyLogoHistory (cf. soft warning).
    logo = models.FileField(
        upload_to=_company_logo_upload_to,
        storage=asset_storage,
        blank=True,
        validators=[validate_image_or_svg],
    )
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("name",)
        verbose_name_plural = "companies"
        indexes = (
            models.Index(fields=["status"]),
            models.Index(fields=["country"]),
        )
        constraints = (
            # closed_year doit être ≥ founded_year (les deux peuvent être null).
            # Auto-reference parent (depth-1 cycle) gérée par clean() Python —
            # MariaDB refuse F("id") dans un CHECK (AUTO_INCREMENT non
            # référençable). La protection applicative dans clean() couvre
            # depth-1 et depth-N.
            models.CheckConstraint(
                condition=models.Q(closed_year__isnull=True)
                | models.Q(founded_year__isnull=True)
                | models.Q(closed_year__gte=models.F("founded_year")),
                name="company_closed_after_founded",
            ),
        )

    def clean(self) -> None:
        """Détection de cycle dans la hiérarchie parent (profondeur ≥ 2).

        Remonte la chaîne `parent.parent...` jusqu'à 10 niveaux ; si on
        retombe sur self, lève ValidationError. Coût marginal (10 selects
        au pire), seulement appelé via full_clean() → admin / save() override.
        Pattern préféré au CheckConstraint qui ne sait pas exprimer
        une transitivité.
        """
        super().clean()
        if self.parent_id is None:
            return
        seen = {self.pk} if self.pk else set()
        current = self.parent
        depth = 0
        while current is not None and depth < 10:
            if current.pk in seen:
                raise ValidationError(
                    {
                        "parent": "Hiérarchie cyclique détectée — un studio ne peut pas être son propre ancêtre."
                    }
                )
            seen.add(current.pk)
            current = current.parent
            depth += 1

    def save(self, *args, **kwargs):  # noqa: DJ012 — save placé après clean() pour cohérence avec l'ordre d'exécution (save appelle clean)
        # On veut SEULEMENT clean() (détection de cycle parent) et les
        # validators de champs — pas validate_constraints() qui évalue les
        # Q en Python et peine sur les expressions F (faux positifs sur
        # `closed_year >= founded_year` quand l'un est NULL). La contrainte
        # DB se déclenche au commit SQL pour le vrai garde-fou.
        self.clean_fields(exclude=("logo",))
        self.clean()
        super().save(*args, **kwargs)


class CompanyEvent(TimeStampedModel):
    """Événement éditorial dans la timeline d'un studio.

    Timeline narrative type Wikipedia "History" section : fondation,
    fermeture, acquisition, fusion, renommage, restructuration, IPO.
    Le `related_company` (FK self via Company) pointe vers l'autre studio
    impliqué dans l'event (ex: ACQUIRED → l'acquéreur). `on_delete=SET_NULL`
    pour préserver l'event si l'autre Company disparaît.

    Distinct de simple_history (HistoricalCompany) qui tracke les modifs
    techniques admin — CompanyEvent porte une narration humaine.
    """

    class Kind(models.TextChoices):
        FOUNDED = "FOUNDED", "Fondation"
        CLOSED = "CLOSED", "Fermeture"
        ACQUIRED = "ACQUIRED", "Acquisition"
        MERGED = "MERGED", "Fusion"
        RENAMED = "RENAMED", "Renommage"
        LOGO_CHANGED = "LOGO_CHANGED", "Logo changé"
        RESTRUCTURED = "RESTRUCTURED", "Restructuration"
        IPO = "IPO", "Introduction en bourse"
        OTHER = "OTHER", "Autre"

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="events",
    )
    year = models.PositiveSmallIntegerField()
    # `month` optionnel : permet une granularité au mois quand la source
    # le donne, sinon affichage année seule.
    month = models.PositiveSmallIntegerField(null=True, blank=True)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    # FK plutôt qu'un slug CharField : les renames ne cassent pas les liens
    # historiques (FK vers id, slug peut changer). SET_NULL pour préserver
    # l'événement si la Company autre disparaît.
    related_company = models.ForeignKey(
        Company,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="referenced_in_events",
    )
    # Pour les events kind=LOGO_CHANGED : pointe vers la version du logo
    # correspondante. Permet à la timeline de rendre un thumbnail. FK plutôt
    # qu'image directe pour éviter la duplication de storage (le logo est
    # déjà stocké dans CompanyLogoHistory).
    logo_history = models.ForeignKey(
        "CompanyLogoHistory",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="events",
        help_text=(
            "Pour kind=LOGO_CHANGED : pointe vers la version du logo "
            "(rendu visuel dans la timeline)."
        ),
    )
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("year", "month", "id")
        indexes = (models.Index(fields=["company", "year"]),)

    def __str__(self) -> str:
        return f"{self.company.name} — {self.get_kind_display()} ({self.year})"


class CompanyNameHistory(TimeStampedModel):
    """Anciens noms d'un studio + leur slug d'époque.

    Sert (a) à afficher "Anciennement connu sous le nom de…" sur la fiche
    et (b) à redirect 302 quand un visiteur arrive sur `/studios/<old-slug>/`
    après un renommage (CompanyViewSet.get_object remonte ici).

    Workflow rename : (1) créer manuellement une ligne ici avec ancien
    name + slug, (2) modifier Company.slug. Pas de signal post_save (trop
    magique pour distinguer création vs rename via historical track).

    Pas d'historisation simple_history ici : cette table EST déjà un
    historique, méta-historiser n'a pas de sens éditorial.
    """

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="name_history",
    )
    name = models.CharField(max_length=200)
    # Unique global : un slug archivé sert d'index de redirection 302
    # et doit pointer vers exactement une cible.
    slug = models.SlugField(max_length=220, unique=True)
    valid_from_year = models.PositiveSmallIntegerField(null=True, blank=True)
    valid_to_year = models.PositiveSmallIntegerField(null=True, blank=True)
    comment = models.CharField(max_length=200, blank=True, default="")

    class Meta:
        ordering = ("company", "-valid_to_year", "-valid_from_year")
        indexes = (models.Index(fields=["slug"]),)
        verbose_name_plural = "company name histories"

    def __str__(self) -> str:
        return f"{self.company.name} ← {self.name}"


class CompanyLogoHistory(TimeStampedModel):
    """Versions historiques du logo d'un studio.

    Sert (a) à exposer une frise "Évolution du logo" sur la fiche, et
    (b) à illustrer les CompanyEvent kind=LOGO_CHANGED via FK
    (cf. CompanyEvent.logo_history). `Company.logo` reste le logo
    courant — cette table archive uniquement les anciennes versions.

    Workflow : (1) créer manuellement une ligne ici avec l'ancien logo
    + dates AVANT de re-uploader sur Company.logo (qui écrase via
    OverwriteStorage). Soft warning admin (cf. CompanyAdmin.save_model)
    si l'admin oublie.

    Pas d'historisation simple_history dessus : cette table EST déjà
    un historique éditorial.
    """

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="logo_history",
    )
    # Path versionné (cf. _company_logo_history_upload_to) — chaque
    # version persiste sur disque, séparée du logo courant.
    # `storage=asset_storage` (OverwriteStorage) : si un re-upload tombe
    # sur le même path (ex: re-seed, correction), on écrase plutôt que
    # de générer un suffixe random qui casserait l'idempotence.
    # `blank=True` : permet de créer une entrée éditoriale "logo de cette
    # époque, image pas encore disponible" (le frontend rend un placeholder
    # gris dans ce cas). Évite de bloquer la saisie historique.
    image = models.FileField(
        upload_to=_company_logo_history_upload_to,
        storage=asset_storage,
        blank=True,
        validators=[validate_image_or_svg],
    )
    valid_from_year = models.PositiveSmallIntegerField(null=True, blank=True)
    valid_to_year = models.PositiveSmallIntegerField(null=True, blank=True)
    comment = models.CharField(max_length=200, blank=True, default="")

    class Meta:
        ordering = ("company", "valid_from_year", "id")
        indexes = (models.Index(fields=["company", "valid_from_year"]),)
        verbose_name_plural = "company logo histories"

    def __str__(self) -> str:
        return f"{self.company.name} — logo {self.valid_from_year or '?'}"


class CompanyExternalLink(TimeStampedModel):
    """Lien externe optionnel d'un studio vers une référence éditoriale ou un site.

    Miroir de GameExternalLink (cf. plus bas dans ce fichier). Le front
    expose ces liens en bas de la fiche studio, groupés par kind avec
    une icône appropriée. Comme pour les jeux, la table reste optionnelle :
    la majorité des studios n'auront pas de liens seedés au départ.

    Contrainte unique (company, kind) : une URL par plateforme par studio.
    Pour multiplier les URLs (ex: Twitter EN + Twitter JP), utiliser OTHER.
    """

    class Kind(models.TextChoices):
        WIKIPEDIA = "WIKIPEDIA", "Wikipédia"
        MOBYGAMES = "MOBYGAMES", "MobyGames"
        OFFICIAL = "OFFICIAL", "Site officiel"
        TWITTER = "TWITTER", "Twitter / X"
        BLUESKY = "BLUESKY", "Bluesky"
        LINKEDIN = "LINKEDIN", "LinkedIn"
        YOUTUBE = "YOUTUBE", "YouTube"
        IGDB = "IGDB", "IGDB"
        GIANTBOMB = "GIANTBOMB", "Giant Bomb"
        OTHER = "OTHER", "Autre"

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="external_links",
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    url = models.URLField(max_length=500)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("company", "kind")
        indexes = (models.Index(fields=["company", "kind"]),)
        constraints = (
            models.UniqueConstraint(
                fields=("company", "kind"),
                name="unique_company_external_link_kind",
            ),
        )

    def __str__(self) -> str:
        return f"{self.company.name} — {self.get_kind_display()}"


class Platform(_SluggedModel):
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


def _age_rating_image_path(instance: "AgeRating", filename: str) -> str:
    ext = _safe_ext(filename, default="png", allowed=_ALL_IMAGE_EXTENSIONS)
    org_slug = instance.organization.code.lower() if instance.organization_id else "unknown"
    return f"age_ratings/{org_slug}-{slugify(instance.code)}.{ext}"


def _content_descriptor_image_path(instance: "ContentDescriptor", filename: str) -> str:
    ext = _safe_ext(filename, default="png", allowed=_ALL_IMAGE_EXTENSIONS)
    org_slug = instance.organization.code.lower() if instance.organization_id else "unknown"
    return f"content_descriptors/{org_slug}-{instance.code}.{ext}"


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


class GameQuerySet(models.QuerySet):
    """QuerySet de `Game` avec le filtre de visibilité publique."""

    def published(self) -> "GameQuerySet":
        """Exclut les brouillons et jeux dépubliés (`published_at` NULL).

        Source de vérité du workflow draft→published : tout queryset exposé via
        l'API publique passe par ce filtre (cf. `GameService`)."""
        return self.filter(published_at__isnull=False)


class Game(_SluggedModel):
    class Category(models.TextChoices):
        MAIN_GAME = "MAIN_GAME", "Main game"
        DLC = "DLC", "DLC"
        EXPANSION = "EXPANSION", "Expansion"
        REMAKE = "REMAKE", "Remake"
        COLLECTION = "COLLECTION", "Collection"

    class Status(models.TextChoices):
        RELEASED = "RELEASED", "Released"
        EARLY_ACCESS = "EARLY_ACCESS", "Early access"
        BETA = "BETA", "Beta"
        ALPHA = "ALPHA", "Alpha"
        CANCELLED = "CANCELLED", "Cancelled"
        RUMORED = "RUMORED", "Rumored"

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)

    category = models.CharField(max_length=20, choices=Category.choices, default=Category.MAIN_GAME)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.RELEASED)
    first_release_year = models.PositiveSmallIntegerField(null=True, blank=True)
    parent_game = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="children",
        help_text="Jeu parent : pour un DLC/expansion, le main game ; pour un remake, l'original.",
    )

    genres = models.ManyToManyField(Genre, related_name="games", blank=True)
    franchises = models.ManyToManyField(Franchise, related_name="games", blank=True)
    tags = models.ManyToManyField(Tag, related_name="games", blank=True)

    # M2M self-référentielle asymétrique : un Game de catégorie COLLECTION
    # référence les Games qu'il contient (ex: 'UNCHARTED Collection' →
    # Uncharted 1, 2, 3). Asymétrique car la relation n'est pas réciproque
    # (Uncharted 1 est *contenu dans* la Collection, pas l'inverse). Le
    # reverse `part_of_collections` permet à un jeu de remonter ses
    # collections parents (un même jeu peut être dans plusieurs
    # collections — ex: Mass Effect 1 dans 'ME Trilogy' *et* 'ME Legendary
    # Edition'). Pas de contrainte DB pour limiter aux Games de catégorie
    # COLLECTION : validation côté admin/UI (cohérent avec `parent_game`).
    included_games = models.ManyToManyField(
        "self",
        symmetrical=False,
        blank=True,
        related_name="part_of_collections",
        help_text=(
            "Jeux inclus dans cette compilation (ex: 'UNCHARTED Collection' "
            "→ Uncharted 1, 2, 3). Réservé aux jeux de catégorie Collection."
        ),
    )

    # Visibilité publique. Publié par défaut (`default=timezone.now`) : un jeu
    # créé via le seed, l'import ou l'admin est visible immédiatement — aucun
    # chemin de création ne posait `published_at`, donc un défaut NULL aurait
    # rendu tout le catalogue invisible. Mettre le champ à NULL (« Dépublier »
    # en admin) RETIRE le jeu de l'API publique : le filtre vit dans
    # `GameQuerySet.published()`, appliqué par tous les querysets de
    # `GameService`. (La data migration 0024 a backfillé l'existant.)
    published_at = models.DateTimeField(
        null=True,
        blank=True,
        default=timezone.now,
        db_index=True,
        help_text="Date de publication. Vide = dépublié (invisible côté public).",
    )

    # Dénormalisation de la « listabilité » (affichage en liste/browse) : évite le
    # JOIN sur les playlists + le `.distinct()` à CHAQUE page de browse. Un jeu est
    # listable s'il est MAIN_GAME/COLLECTION OU s'il a ≥1 playlist visible (les
    # DLC/remakes orphelins restent cachés du browse). Valeur dérivée maintenue par
    # signaux (pre_save Game + post_save/delete Playlist) et backfillée par migration
    # — même pattern que `GameRelease.countries_hash`. ORTHOGONAL à `published_at`
    # (qui pilote la visibilité) : un jeu listable mais dépublié reste invisible.
    is_listable = models.BooleanField(
        default=False,
        db_index=True,
        help_text=(
            "Dénormalisé : jeu affichable en liste/browse (MAIN_GAME/COLLECTION, "
            "ou ≥1 playlist visible). Maintenu par signaux + backfill."
        ),
    )

    objects = GameQuerySet.as_manager()

    # Historique des modifications : qui a changé quoi quand (consultable depuis
    # l'admin via SimpleHistoryAdmin). Ne suit pas les M2M (genres/franchises/tags
    # /included_games) — c'est une limitation de simple_history. Suivre `created_at`
    # / `updated_at` est inutile (la version horodate déjà la modif).
    history = HistoricalRecords(excluded_fields=["created_at", "updated_at"])

    class Meta:
        ordering = ("name",)
        # Indispensable pour la cursor pagination (-created_at, -pk) à grande échelle.
        indexes = (
            models.Index(fields=["-created_at", "-id"]),
            models.Index(fields=["category", "first_release_year"]),
        )

    def __str__(self) -> str:
        # Format admin-friendly : "Nom (année)" pour distinguer rapidement
        # les jeux qui partagent un même titre à des époques différentes
        # (ex: 'Tomb Raider (1996)' vs 'Tomb Raider (2013)'). Affiché dans
        # l'autocomplete admin (ex: PlaylistAdmin → game), les inlines, les
        # list_filter, etc. Le frontend lit `game.name` directement, donc
        # ce changement n'a aucun impact côté API/UI utilisateur.
        if self.first_release_year:
            return f"{self.name} ({self.first_release_year})"
        return self.name

    def compute_is_listable(self) -> bool:
        """Source de vérité de `is_listable` (dénormalisé). MAIN_GAME/COLLECTION
        sont toujours listables ; les autres catégories (DLC/expansion/remake) le
        sont seulement si elles ont ≥1 playlist visible. Recalculé par les signaux.
        Indépendant de `published_at`."""
        if self.category in (self.Category.MAIN_GAME, self.Category.COLLECTION):
            return True
        if not self.pk:
            return False
        return self.playlists.filter(is_visible=True).exists()


class GameAlternativeName(TimeStampedModel):
    """Nom alternatif d'un jeu : nom original (avant traduction), traduction
    localisée, romanisation, alias communautaire, ancien titre.

    `Game.name` reste le titre principal d'affichage (listes, cartes, H1, SEO,
    slug — comportement inchangé). Cette table enrichit la donnée pour :
    - la page de détail (sous-titre H1 « aka <nom original> » + section
      « À propos » listant tous les noms typés)
    - la recherche (taper « BG3 » trouve « Baldur's Gate 3 » via un ALIAS,
      taper « The Plucky Squire » trouve « Le Vaillant Petit Page » via le
      ORIGINAL)

    Le « nom original » est juste `kind=ORIGINAL` (pas un champ séparé sur Game)
    pour avoir une seule mécanique à maintenir : un Game peut avoir 0 entrée
    ORIGINAL (le name principal EST déjà l'original) ou 1 (le name principal
    est une traduction).
    """

    class Kind(models.TextChoices):
        ORIGINAL = "ORIGINAL", "Nom original"
        LOCALIZED = "LOCALIZED", "Nom localisé"
        ROMANIZATION = "ROMANIZATION", "Romanisation"
        ALIAS = "ALIAS", "Acronyme / Alias"
        HISTORICAL = "HISTORICAL", "Ancien titre"
        # Catégorie « catch-all » pour les variantes qui ne rentrent dans
        # aucune des autres : édition spéciale renommée, sous-titre marketing
        # régional, nom commercial vs nom de code, etc.
        OTHER = "OTHER", "Nom alternatif"

    game = models.ForeignKey(
        Game,
        on_delete=models.CASCADE,
        related_name="alternative_names",
    )
    name = models.CharField(max_length=200)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    # Code ISO 639-1 (fr, en, ja, de…). Optionnel : un ALIAS « BG3 » ou une
    # ROMANIZATION technique n'ont pas forcément de langue spécifique.
    language = models.CharField(max_length=8, blank=True, default="")
    comment = models.CharField(
        max_length=200,
        blank=True,
        default="",
        help_text="Note libre, ex: « Sortie japonaise originale », « Acronyme communautaire »",
    )
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("game", "kind", "language", "name")
        indexes = (
            models.Index(fields=["game", "kind"]),
            # Index sur `name` pour le coût du `LIKE %term%` ajouté dans
            # GameViewSet.search_fields = (..., "alternative_names__name").
            models.Index(fields=["name"]),
        )
        constraints = (
            # Empêche les doublons exacts (même alias en double sur le même
            # jeu). Autorise plusieurs LOCALIZED dans la même langue (rare
            # mais légitime : sous-titre vs titre court vs forme longue).
            models.UniqueConstraint(
                fields=("game", "kind", "language", "name"),
                name="unique_game_alt_name",
            ),
        )

    def __str__(self) -> str:
        suffix = f" [{self.language}]" if self.language else ""
        return f"{self.name}{suffix} ({self.get_kind_display()})"


class GameCompany(TimeStampedModel):
    """Jointure Game ↔ Company avec rôle. Une même Company peut être à plusieurs rôles sur un même jeu."""

    class Role(models.TextChoices):
        DEVELOPER = "DEVELOPER", "Developer"
        PUBLISHER = "PUBLISHER", "Publisher"
        PORTER = "PORTER", "Porter"
        SUPPORTER = "SUPPORTER", "Supporter"

    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="companies")
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="games")
    role = models.CharField(max_length=20, choices=Role.choices)

    class Meta:
        ordering = ("role", "company__name")
        constraints = (
            models.UniqueConstraint(
                fields=("game", "company", "role"),
                name="unique_game_company_role",
            ),
        )
        indexes = (
            models.Index(fields=["game", "role"]),
            models.Index(fields=["company", "role"]),
        )

    def __str__(self) -> str:
        return f"{self.game.name} — {self.get_role_display()}: {self.company.name}"


class GameRelease(TimeStampedModel):
    """Sortie d'un jeu sur une plateforme avec une portée géographique.

    Portée géo : `is_worldwide=True` (mondial) OU `countries` (M2M Country) avec
    1+ pays. Les deux sont mutuellement exclusifs (validé via clean()).

    Un même (game, platform, edition, géographie) doit être unique. Comme la M2M
    `countries` ne peut pas figurer dans `unique_together`, on stocke un hash
    canonique `countries_hash` (ex: "WW", "DE-AT-CH", "PL") recalculé à chaque
    modification de la M2M via signal m2m_changed.

    `barcode` (EAN-13/UPC-A/JAN) est unique globalement quand renseigné. Nullable
    pour permettre plusieurs releases sans code-barre (digital, anciennes
    générations) sans violer UNIQUE en MariaDB.
    """

    class Status(models.TextChoices):
        RELEASED = "RELEASED", "Released"
        EARLY_ACCESS = "EARLY_ACCESS", "Early access"
        TBA = "TBA", "To be announced"
        CANCELLED = "CANCELLED", "Cancelled"

    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="releases")
    platform = models.ForeignKey(Platform, on_delete=models.PROTECT, related_name="releases")
    edition = models.CharField(
        max_length=80,
        blank=True,
        default="",
        help_text="Édition spécifique (Deluxe, Collector, ...). Vide = édition standard.",
    )
    is_worldwide = models.BooleanField(
        default=False,
        help_text="True = sortie mondiale. Mutuellement exclusif avec `countries`.",
    )
    countries = models.ManyToManyField(
        Country,
        blank=True,
        related_name="releases",
        help_text="Pays cibles (vide si is_worldwide=True).",
    )
    countries_hash = models.CharField(
        max_length=255,
        blank=True,
        default="",
        help_text="Représentation canonique de (is_worldwide, countries). Recalculé via signal.",
    )
    release_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.RELEASED)
    barcode = models.CharField(
        max_length=20,
        blank=True,
        null=True,
        unique=True,
        db_index=True,
        help_text="EAN-13 / UPC-A / JAN. Unique globalement quand renseigné.",
    )

    # Historique simple_history. Exclut les champs auto-mutés (countries_hash
    # recalculé par signal, timestamps) pour ne pas créer une version par tick.
    history = HistoricalRecords(excluded_fields=["countries_hash", "created_at", "updated_at"])

    class Meta:
        ordering = ("release_date", "platform__name")
        constraints = (
            models.UniqueConstraint(
                fields=("game", "platform", "edition", "countries_hash"),
                name="unique_game_platform_edition_geo",
            ),
            # Garde-fou DB pour l'invariant `is_worldwide XOR countries` :
            # is_worldwide=True → countries_hash doit être 'WW' (jamais autre chose).
            # Le hash vide ('') est toléré : c'est l'état transitoire en création
            # avant le premier `add()` sur la M2M countries (cf. signals.py).
            models.CheckConstraint(
                condition=(
                    models.Q(is_worldwide=True, countries_hash="WW") | models.Q(is_worldwide=False)
                ),
                name="release_worldwide_iff_hash_ww",
            ),
        )
        indexes = (
            models.Index(fields=["game", "platform"]),
            models.Index(fields=["release_date"]),
        )

    def __str__(self) -> str:
        date_part = self.release_date.isoformat() if self.release_date else "TBA"
        edition_part = f" {self.edition}" if self.edition else ""
        geo = "WW" if self.is_worldwide else (self.countries_hash or "—")
        return f"{self.game.name} — {self.platform.abbreviation or self.platform.name}{edition_part} ({geo}, {date_part})"

    def clean(self) -> None:
        """Valide l'invariant `is_worldwide` XOR `countries` (mondial OU des pays,
        jamais les deux, jamais aucun).

        Portée : exécuté par `full_clean()` (formulaire admin standalone, scripts,
        tests). NE tourne PAS sur les `save()` programmatiques/bulk — donc les
        données existantes et le seed (qui créent la release puis `add()` les
        pays) ne sont pas cassés.

        Limite M2M : `countries` n'est lisible que si l'instance a un pk (Django
        interdit l'accès M2M avant le 1er save). Sur une création (pk=None) on ne
        peut donc valider que la partie sûre : si `is_worldwide=False` et qu'aucun
        pays ne peut encore être lu, on ne lève pas (les pays seront ajoutés après
        le save, cf. flux admin/seed). La validation complète de la M2M passe par
        un `full_clean()` post-save (instance avec pk)."""
        super().clean()

        # Flux formulaire admin : `GameReleaseAdminForm.clean()` a déjà normalisé
        # `is_worldwide` et posé `_pending_countries_hash` (le hash géo final, qui
        # peut refléter des countries pas encore committées). On s'y fie pour
        # éviter un faux positif basé sur la M2M encore stale en base.
        pending_hash = getattr(self, "_pending_countries_hash", None)
        if pending_hash is not None:
            has_countries = pending_hash not in ("", "WW")
        elif self.pk:
            has_countries = self.countries.exists()
        else:
            # Création hors formulaire admin (pk=None, pas de hint) : la M2M
            # `countries` n'est pas encore accessible. On ne peut valider que la
            # partie sûre → on ne lève pas (cf. docstring, pays ajoutés post-save).
            return

        if self.is_worldwide and has_countries:
            raise ValidationError(
                {
                    "is_worldwide": (
                        "Une release mondiale ne doit pas cibler de pays : "
                        "décocher `is_worldwide` ou vider `countries`."
                    )
                }
            )
        if not self.is_worldwide and not has_countries:
            raise ValidationError(
                {
                    "countries": (
                        "Une release non mondiale doit cibler au moins un pays "
                        "(ou cocher `is_worldwide`)."
                    )
                }
            )

    def compute_countries_hash(self) -> str:
        """Représentation canonique pour unique_together :
        - 'WW' si is_worldwide=True
        - codes pays triés joints par '-' sinon (ex: 'DE-AT-CH' → 'AT-CH-DE')
        - '' si ni worldwide ni countries (release "fantôme", invalide en théorie).
        """
        if self.is_worldwide:
            return "WW"
        if self.pk:
            codes = sorted(self.countries.values_list("code", flat=True))
            return "-".join(codes)
        return ""

    def get_matching_region_group(self) -> "RegionGroup | None":
        """Retourne le RegionGroup dont l'ensemble de countries matche
        exactement celui de cette release (matching O(1) par countries_hash).

        Préfère les groupes ayant un drapeau dédié (`-flag`), puis tri alpha.
        Retourne None pour les releases mondiales ou sans countries.
        """
        if self.is_worldwide or not self.countries_hash:
            return None
        return (
            RegionGroup.objects.filter(countries_hash=self.countries_hash)
            .order_by("-flag", "name")
            .first()
        )


class GameAgeRating(TimeStampedModel):
    """Classification d'un jeu par un organisme (PEGI/ESRB/USK/CERO).

    Lié au Game (pas à GameRelease) : l'organization joue le rôle de région
    (PEGI=EU, ESRB=NA, USK=DE, CERO=JP). Évite la duplication par plateforme.
    """

    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="age_ratings")
    age_rating = models.ForeignKey(AgeRating, on_delete=models.PROTECT, related_name="games")
    descriptors = models.ManyToManyField(ContentDescriptor, blank=True, related_name="games")

    class Meta:
        ordering = ("age_rating__organization",)
        constraints = (
            models.UniqueConstraint(
                fields=("game", "age_rating"),
                name="unique_game_age_rating",
            ),
        )
        indexes = (models.Index(fields=["game", "age_rating"]),)

    def __str__(self) -> str:
        return f"{self.game.name} — {self.age_rating}"


class AssetVariantStatus(models.TextChoices):
    """État du pipeline de génération des variantes pour un asset image.

    - READY : variantes générées (ou aucune nécessaire). Sert depuis `variants_available`.
    - PENDING : asset uploadé en mode async, en attente du cron `process_pending_assets`.
    - FAILED : la génération a échoué après plusieurs tentatives — visible en admin.
    """

    READY = "READY", "Ready"
    PENDING = "PENDING", "Pending"
    FAILED = "FAILED", "Failed"


class _AbstractImageAsset(TimeStampedModel):
    """Base abstraite : gère image + variantes WebP/AVIF + blurhash + redimensionnement.

    Sous-classes (Asset, ReleaseAsset) :
    - définissent leur propre `image` (avec upload_to spécifique)
    - définissent leur FK métier (game pour Asset, release pour ReleaseAsset)
    - définissent leur `type` choices

    Pipeline async :
        Si `settings.ASSETS_PROCESSING_MODE == "async"`, save() ne génère pas les
        variantes inline ; elle marque `variants_status = PENDING` et le cron
        `process_pending_assets` les traite hors-bande. En "sync" (default dev/test
        et fallback prod si pas de cron), tout est fait inline.
    """

    image: models.ImageField  # défini par les sous-classes (upload_to spécifique)
    alt_text = models.CharField(max_length=200, blank=True)
    order = models.PositiveSmallIntegerField(default=0)
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    blurhash = models.CharField(max_length=40, blank=True)
    variants_generated_at = models.DateTimeField(null=True, blank=True)
    # Format: {"webp": [320, 640, 1280], "avif": [...]}. Évite N appels
    # `storage.exists()` par render dans le serializer (catastrophique sur S3).
    variants_available = models.JSONField(default=dict, blank=True)
    variants_status = models.CharField(
        max_length=10,
        choices=AssetVariantStatus.choices,
        default=AssetVariantStatus.READY,
        db_index=True,
    )
    # En mode async, save() persiste l'ancien path d'image (rename type/order)
    # pour que le cron puisse nettoyer les anciennes variantes au pickup.
    # Vidé une fois le pickup terminé.
    variants_pending_old_name = models.CharField(max_length=200, blank=True, default="")
    variants_attempts = models.PositiveSmallIntegerField(default=0)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        # Garde le path du fichier aligné avec le métier (type/order). django-cleanup
        # supprime automatiquement l'ancien fichier après le save (image.name a changé).
        old_name: str | None = None
        # Nouveau fichier uploadé pas encore commité au storage : un ré-upload avec
        # même extension/type/order garde le même path, donc old_name == image.name
        # après save() → _needs_variants seul ne détecterait pas le ré-upload. On
        # capture le flag avant super().save() pour forcer la régénération.
        file_changed = bool(self.image) and not getattr(self.image, "_committed", True)
        if self.pk and self.image:
            old_name = type(self).objects.filter(pk=self.pk).values_list("image", flat=True).first()
            if old_name and old_name == self.image.name:
                ext = Path(old_name).suffix.lstrip(".").lower() or "bin"
                # On délègue le calcul du path au callable upload_to du champ (asset_upload_to
                # ou release_asset_upload_to selon la sous-classe).
                new_name = self.image.field.upload_to(self, f"x.{ext}")
                if old_name != new_name:
                    if asset_storage.exists(old_name):
                        with asset_storage.open(old_name, "rb") as src:
                            asset_storage.save(new_name, src)
                        self.image.name = new_name
                    else:
                        logger.warning(
                            "asset_rename_source_missing",
                            model=type(self).__name__,
                            pk=self.pk,
                            old_name=old_name,
                            new_name=new_name,
                        )

        super().save(*args, **kwargs)

        # Régénère les variantes WebP + blurhash si :
        # - première sauvegarde avec une image (rien encore traité)
        # - le path de l'original a changé (rename ou ré-upload) → variantes obsolètes
        # - un nouveau fichier a été uploadé (même path mais contenu différent)
        if self.image and self._needs_variants(old_name, file_changed):
            mode = getattr(settings, "ASSETS_PROCESSING_MODE", "sync")
            if mode == "async":
                # On marque pending et on rend la main au client. Le cron
                # `process_pending_assets` régénère hors-bande. variants_pending_old_name
                # permet au cron de nettoyer les anciennes variantes (rename).
                self.variants_status = AssetVariantStatus.PENDING
                self.variants_pending_old_name = old_name or ""
                type(self).objects.filter(pk=self.pk).update(
                    variants_status=self.variants_status,
                    variants_pending_old_name=self.variants_pending_old_name,
                )
            else:
                self._regenerate_derivatives(old_name)

    def _needs_variants(self, old_name: str | None, file_changed: bool = False) -> bool:
        if not self.variants_generated_at:
            return True
        if file_changed:
            return True
        return old_name is not None and old_name != self.image.name

    def _regenerate_derivatives(self, old_name: str | None) -> None:
        # Nettoie les anciennes variantes (rename : leur path ne correspond plus).
        if old_name and old_name != self.image.name:
            image_processing.delete_variants_for(old_name, asset_storage)

        with (
            asset_storage.open(self.image.name, "rb") as fp,
            PILImage.open(fp) as pil,
        ):
            pil.load()
            self.width, self.height = pil.size
            generated = image_processing.generate_variants(pil, self.image.name, asset_storage)
            self.blurhash = image_processing.compute_blurhash(pil)
        self.variants_available = {
            fmt: sorted(widths.keys()) for fmt, widths in generated.items() if widths
        }
        self.variants_generated_at = timezone.now()
        self.variants_status = AssetVariantStatus.READY
        self.variants_pending_old_name = ""
        type(self).objects.filter(pk=self.pk).update(
            width=self.width,
            height=self.height,
            blurhash=self.blurhash,
            variants_available=self.variants_available,
            variants_generated_at=self.variants_generated_at,
            variants_status=self.variants_status,
            variants_pending_old_name="",
        )


class Asset(_AbstractImageAsset):
    class Type(models.TextChoices):
        HERO = "HERO", "Hero"
        LIBRARY = "LIBRARY", "Library"
        ICON = "ICON", "Icon"
        SCREENSHOT = "SCREENSHOT", "Screenshot"
        BANNER = "BANNER", "Banner"
        KEY_ART = "KEY_ART", "Key art"
        LOGO = "LOGO", "Logo"

    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="assets")
    type = models.CharField(max_length=20, choices=Type.choices)
    image = models.ImageField(upload_to=asset_upload_to, storage=asset_storage)

    # Historique : on suit qui a uploadé/changé quelle image. On exclut tous les
    # champs auto-calculés du pipeline image (variants_*, blurhash, width/height,
    # variants_pending_old_name) pour que l'historique reste lisible — sinon
    # chaque passage du cron `process_pending_assets` crée 2 entrées (PENDING→READY).
    history = HistoricalRecords(
        excluded_fields=[
            "width",
            "height",
            "blurhash",
            "variants_available",
            "variants_status",
            "variants_attempts",
            "variants_pending_old_name",
            "variants_generated_at",
            "created_at",
            "updated_at",
        ],
    )

    class Meta:
        ordering = ("type", "order")
        indexes = (models.Index(fields=["game", "type", "order"]),)

    def __str__(self) -> str:
        return f"{self.game.name} — {self.get_type_display()} ({self.order})"


class ReleaseAsset(_AbstractImageAsset):
    """Jaquettes / médias physiques d'une GameRelease (front, back, slipcase, disc).

    Distincte d'Asset (lié au Game) : une même release peut avoir sa propre
    jaquette régionalisée (PEGI 18 sur le verso EU vs ESRB M sur NA, etc.).
    """

    class Type(models.TextChoices):
        COVER_FRONT = "COVER_FRONT", "Cover front"
        COVER_BACK = "COVER_BACK", "Cover back"
        COVER_SLIPCASE = "COVER_SLIPCASE", "Cover slipcase"
        COVER_DISC = "COVER_DISC", "Cover disc"

    release = models.ForeignKey("GameRelease", on_delete=models.CASCADE, related_name="covers")
    type = models.CharField(max_length=20, choices=Type.choices)
    image = models.ImageField(upload_to=release_asset_upload_to, storage=asset_storage)

    # Historique : même politique d'exclusion qu'Asset — on ignore tous les champs
    # auto-mutés par le pipeline image (variants_*, blurhash, dimensions) sinon
    # chaque tick du cron `process_pending_assets` créerait une entrée.
    history = HistoricalRecords(
        excluded_fields=[
            "width",
            "height",
            "blurhash",
            "variants_available",
            "variants_status",
            "variants_attempts",
            "variants_pending_old_name",
            "variants_generated_at",
            "created_at",
            "updated_at",
        ],
    )

    class Meta:
        ordering = ("type", "order")
        indexes = (models.Index(fields=["release", "type", "order"]),)

    def __str__(self) -> str:
        return f"{self.release} — {self.get_type_display()} ({self.order})"


class GameExternalLink(TimeStampedModel):
    """Lien externe optionnel d'un jeu vers une boutique, un référencement
    ou une page éditoriale (Steam, Epic, Wikipedia, IGDB, etc.).

    Le rendu front (sidebar méta de la fiche jeu) liste ces liens groupés par
    `kind` avec une icône appropriée. La table reste optionnelle : la majorité
    des jeux du catalogue n'auront pas de liens externes seedés au départ ;
    l'admin permet d'en ajouter manuellement au fil du temps.

    Contrainte unique (`game`, `kind`) : on ne stocke qu'une URL par
    plateforme et par jeu — pas de doublons "Steam US" vs "Steam EU" qui
    pollueraient l'affichage. Pour ce cas, utiliser `OTHER` + URL spécifique.
    """

    class Kind(models.TextChoices):
        STEAM = "STEAM", "Steam"
        EPIC = "EPIC", "Epic Games Store"
        GOG = "GOG", "GOG"
        NINTENDO = "NINTENDO", "Nintendo eShop"
        PLAYSTATION = "PLAYSTATION", "PlayStation Store"
        XBOX = "XBOX", "Xbox / Microsoft Store"
        WIKIPEDIA = "WIKIPEDIA", "Wikipédia"
        IGDB = "IGDB", "IGDB"
        OFFICIAL = "OFFICIAL", "Site officiel"
        OTHER = "OTHER", "Autre"

    game = models.ForeignKey(
        Game,
        on_delete=models.CASCADE,
        related_name="external_links",
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    url = models.URLField(max_length=500)
    history = HistoricalRecords(excluded_fields=_HISTORY_EXCLUDED_TIMESTAMPS)

    class Meta:
        ordering = ("game", "kind")
        indexes = (models.Index(fields=["game", "kind"]),)
        constraints = (
            models.UniqueConstraint(
                fields=("game", "kind"),
                name="unique_game_external_link_kind",
            ),
        )

    def __str__(self) -> str:
        return f"{self.game.name} — {self.get_kind_display()}"
