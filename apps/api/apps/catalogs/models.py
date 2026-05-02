from pathlib import Path

from django.db import models
from django.utils import timezone
from django.utils.text import slugify
from PIL import Image as PILImage

from . import image_processing
from .storage import OverwriteStorage

asset_storage = OverwriteStorage()

# Largeur du bucket pour le sharding par ID. 1000 = 1 dossier bucket par tranche
# de 1000 jeux. Avec 1M jeux : 1000 buckets x 1000 jeux = lisible et scalable.
ASSET_BUCKET_WIDTH = 1000


def _bucket_label(game_id: int) -> str:
    start = (game_id // ASSET_BUCKET_WIDTH) * ASSET_BUCKET_WIDTH
    end = start + ASSET_BUCKET_WIDTH - 1
    return f"{start:05d}-{end:05d}"


def asset_upload_to(instance: "Asset", filename: str) -> str:
    """Path callable : games/<bucket>/<game_id>/<type>_<order>.<ext>."""
    ext = Path(filename).suffix.lstrip(".").lower() or "bin"
    return f"games/{_bucket_label(instance.game_id)}/{instance.game_id}/{instance.type.lower()}_{instance.order}.{ext}"


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class _SluggedModel(TimeStampedModel):
    """Base abstraite pour les modèles à clef métier slug auto-générée."""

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


class Genre(_SluggedModel):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ("name",)


class Franchise(_SluggedModel):
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ("name",)


class Tag(_SluggedModel):
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ("name",)


class Game(_SluggedModel):
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)

    genres = models.ManyToManyField(Genre, related_name="games", blank=True)
    franchises = models.ManyToManyField(Franchise, related_name="games", blank=True)
    tags = models.ManyToManyField(Tag, related_name="games", blank=True)

    class Meta:
        ordering = ("name",)
        # Indispensable pour la cursor pagination (-created_at, -pk) à grande échelle.
        indexes = (models.Index(fields=["-created_at", "-id"]),)


class Asset(TimeStampedModel):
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
    alt_text = models.CharField(max_length=200, blank=True)
    order = models.PositiveSmallIntegerField(default=0)
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    blurhash = models.CharField(max_length=40, blank=True)
    variants_generated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("type", "order")
        indexes = (models.Index(fields=["game", "type", "order"]),)

    def __str__(self) -> str:
        return f"{self.game.name} — {self.get_type_display()} ({self.order})"

    def save(self, *args, **kwargs):
        # Garde le path du fichier aligné avec le métier (type/order). django-cleanup
        # supprime automatiquement l'ancien fichier après le save (image.name a changé).
        old_name: str | None = None
        if self.pk and self.image:
            old_name = type(self).objects.filter(pk=self.pk).values_list("image", flat=True).first()
            if old_name and old_name == self.image.name:
                ext = Path(old_name).suffix.lstrip(".").lower() or "bin"
                new_name = asset_upload_to(self, f"x.{ext}")
                if old_name != new_name and asset_storage.exists(old_name):
                    with asset_storage.open(old_name, "rb") as src:
                        asset_storage.save(new_name, src)
                    self.image.name = new_name

        super().save(*args, **kwargs)

        # Régénère les variantes WebP + blurhash si :
        # - première sauvegarde avec une image (rien encore traité)
        # - le path de l'original a changé (rename ou ré-upload) → variantes obsolètes
        if self.image and self._needs_variants(old_name):
            self._regenerate_derivatives(old_name)

    def _needs_variants(self, old_name: str | None) -> bool:
        if not self.variants_generated_at:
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
            image_processing.generate_variants(pil, self.image.name, asset_storage)
            self.blurhash = image_processing.compute_blurhash(pil)
        self.variants_generated_at = timezone.now()
        type(self).objects.filter(pk=self.pk).update(
            width=self.width,
            height=self.height,
            blurhash=self.blurhash,
            variants_generated_at=self.variants_generated_at,
        )
