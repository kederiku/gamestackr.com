from pathlib import Path

from django.db import models
from django.utils.text import slugify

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


class Game(_SluggedModel):
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(blank=True)

    genres = models.ManyToManyField(Genre, related_name="games", blank=True)
    franchises = models.ManyToManyField(Franchise, related_name="games", blank=True)

    class Meta:
        ordering = ("name",)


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

    class Meta:
        ordering = ("type", "order")
        indexes = (models.Index(fields=["game", "type", "order"]),)

    def __str__(self) -> str:
        return f"{self.game.name} — {self.get_type_display()} ({self.order})"

    def save(self, *args, **kwargs):
        # Si type ou order change sans réupload, on déplace le fichier physique
        # pour garder le path aligné avec le métier. django-cleanup supprime
        # automatiquement l'ancien fichier après le save (image.name a changé).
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
