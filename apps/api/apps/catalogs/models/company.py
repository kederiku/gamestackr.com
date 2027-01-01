from django.core.exceptions import ValidationError
from django.db import models
from simple_history.models import HistoricalRecords

from core.models import SluggedModel, TimeStampedModel

from ..validators import validate_image_or_svg
from . import (
    _HISTORY_EXCLUDED_TIMESTAMPS,
    _company_logo_history_upload_to,
    _company_logo_upload_to,
    asset_storage,
)


class Company(SluggedModel):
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

    def save(self, *args, **kwargs):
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

    Miroir de GameExternalLink (cf. game.py). Le front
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
