from pathlib import Path

from django.conf import settings
from django.db import models
from django.utils import timezone
from simple_history.models import HistoricalRecords

from core.models import TimeStampedModel

from .. import image_processing
from . import asset_storage, asset_upload_to, logger, release_asset_upload_to
from .game import Game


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

        derivatives = image_processing.generate_derivatives(self.image.name, asset_storage)
        self.width = derivatives.width
        self.height = derivatives.height
        self.blurhash = derivatives.blurhash
        self.variants_available = derivatives.variants_available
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
