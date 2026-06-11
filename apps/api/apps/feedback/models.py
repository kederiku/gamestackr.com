"""Feedback utilisateur : messages de contact et signalements d'erreur.

Deux modèles create-only côté API (POST publics, AllowAny) consultés et
traités exclusivement via l'admin Django. L'anti-spam (honeypot + time-trap)
vit dans `spam.py`, les notifications email dans `notifications.py`.
"""

from django.conf import settings
from django.db import models

from core.models import TimeStampedModel


class ContactMessage(TimeStampedModel):
    """Message envoyé via la page contact publique."""

    class Status(models.TextChoices):
        NEW = "NEW", "Nouveau"
        IN_PROGRESS = "IN_PROGRESS", "En cours"
        RESOLVED = "RESOLVED", "Traité"
        SPAM = "SPAM", "Spam"

    name = models.CharField(max_length=100)
    email = models.EmailField()
    subject = models.CharField(max_length=200, blank=True)
    message = models.TextField(max_length=5000)
    # SET_NULL : la suppression d'un compte (droit RGPD) ne doit pas effacer
    # le message — il redevient simplement anonyme.
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="contact_messages",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)

    class Meta:
        ordering = ("-created_at",)
        indexes = (models.Index(fields=["status", "-created_at"]),)

    def __str__(self) -> str:
        return f"{self.name} — {self.subject or self.message[:40]}"


class Report(TimeStampedModel):
    """Signalement d'erreur sur une fiche (game/studio) ou une vidéo.

    Une seule table pour les trois cibles : 3 FK explicites nullables +
    CheckConstraint « exactement une » (plutôt qu'une GenericForeignKey,
    illisible en admin et impossible à contraindre en DB).
    """

    class Category(models.TextChoices):
        # Fiches game / studio.
        INCORRECT_INFO = "INCORRECT_INFO", "Information incorrecte"
        MISSING_INFO = "MISSING_INFO", "Information manquante"
        # Vidéos.
        VIDEO_BROKEN = "VIDEO_BROKEN", "La vidéo ne se lance pas"
        VIDEO_UNAVAILABLE = "VIDEO_UNAVAILABLE", "Vidéo supprimée ou indisponible"
        # Commun.
        OTHER = "OTHER", "Autre"

    class Status(models.TextChoices):
        NEW = "NEW", "Nouveau"
        CONFIRMED = "CONFIRMED", "Confirmé"
        FIXED = "FIXED", "Corrigé"
        REJECTED = "REJECTED", "Rejeté"

    # CASCADE : un signalement n'a aucun sens sans sa cible.
    game = models.ForeignKey(
        "catalogs.Game",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="reports",
    )
    company = models.ForeignKey(
        "catalogs.Company",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="reports",
    )
    video = models.ForeignKey(
        "streaming.Video",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="reports",
    )

    category = models.CharField(max_length=20, choices=Category.choices)
    message = models.TextField(max_length=2000, blank=True)
    # Optionnel : permet de recontacter un signaleur anonyme.
    email = models.EmailField(blank=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reports",
    )
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)

    class Meta:
        ordering = ("-created_at",)
        indexes = (models.Index(fields=["status", "-created_at"]),)
        constraints = (
            models.CheckConstraint(
                condition=(
                    models.Q(game__isnull=False, company__isnull=True, video__isnull=True)
                    | models.Q(game__isnull=True, company__isnull=False, video__isnull=True)
                    | models.Q(game__isnull=True, company__isnull=True, video__isnull=False)
                ),
                name="feedback_report_exactly_one_target",
            ),
        )

    @property
    def target(self):
        """La cible concrète du signalement (Game, Company ou Video)."""
        return self.game or self.company or self.video

    def __str__(self) -> str:
        return f"{self.get_category_display()} — {self.target}"


# Catégories admises par type de cible. Validé côté serializer : la DB ne
# contraint que « exactement une cible », pas la cohérence cible ↔ catégorie.
CATEGORIES_BY_TARGET: dict[str, frozenset[str]] = {
    "game": frozenset(
        {Report.Category.INCORRECT_INFO, Report.Category.MISSING_INFO, Report.Category.OTHER}
    ),
    "company": frozenset(
        {Report.Category.INCORRECT_INFO, Report.Category.MISSING_INFO, Report.Category.OTHER}
    ),
    "video": frozenset(
        {Report.Category.VIDEO_BROKEN, Report.Category.VIDEO_UNAVAILABLE, Report.Category.OTHER}
    ),
}
