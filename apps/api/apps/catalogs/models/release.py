from django.core.exceptions import ValidationError
from django.db import models
from simple_history.models import HistoricalRecords

from core.models import TimeStampedModel

from .game import Game
from .taxonomy import Country, Platform, RegionGroup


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
