from django.db import models

from core.models import SluggedModel, TimeStampedModel


class Creator(SluggedModel):
    """Auteur YouTube d'une playlist (chaîne, avatar, handle)."""

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    channel_url = models.URLField(max_length=500)
    avatar_url = models.URLField(max_length=500, blank=True)

    class Meta:
        ordering = ("name",)


class PlaylistQuerySet(models.QuerySet):
    """QuerySet de `Playlist` avec le filtre de visibilité publique."""

    def visible(self) -> "PlaylistQuerySet":
        """Exclut les playlists masquées (`is_visible=False`).

        Source de vérité de la visibilité publique : tout queryset exposé via
        l'API publique passe par ce filtre (cf. `PlaylistService`,
        `CreatorService`, sitemap)."""
        return self.filter(is_visible=True)


class Playlist(TimeStampedModel):
    """Liste ordonnée de vidéos YouTube d'un Creator pour un Game donné."""

    name = models.CharField(max_length=200)
    creator = models.ForeignKey(Creator, on_delete=models.CASCADE, related_name="playlists")
    game = models.ForeignKey("catalogs.Game", on_delete=models.CASCADE, related_name="playlists")
    # Permet de masquer une playlist côté API publique sans la supprimer
    # (modération, vidéos privées en masse, contenu obsolète à retirer
    # temporairement). Les vidéos d'une playlist non visible sont également
    # filtrées (cascade applicative dans les ViewSets — pas de champ sur Video).
    # `db_index=True` car filtré sur tous les list endpoints publics.
    is_visible = models.BooleanField(default=True, db_index=True)

    objects = PlaylistQuerySet.as_manager()

    class Meta:
        ordering = ("-created_at",)
        # Index composites : tous les list endpoints scopés filtrent
        # systématiquement `is_visible=True` en plus de `creator`/`game`
        # (cf. CreatorViewSet stats, PlaylistFilter, row_playlists). Les
        # composites couvrent aussi les lookups `creator`/`game` seuls via le
        # préfixe gauche → les index simples précédents étaient redondants.
        indexes = (
            models.Index(fields=["creator", "is_visible"]),
            models.Index(fields=["game", "is_visible"]),
        )

    def __str__(self) -> str:
        return f"{self.name} — {self.creator.name}"


class VideoQuerySet(models.QuerySet):
    """QuerySet de `Video` avec la cascade de visibilité de la playlist."""

    def visible(self) -> "VideoQuerySet":
        """Une vidéo n'est servie que si sa playlist est visible.

        Cascade applicative de `Playlist.is_visible` (pas de champ de
        visibilité sur Video) — à appliquer sur tout queryset exposé via
        l'API publique."""
        return self.filter(playlist__is_visible=True)


class Video(TimeStampedModel):
    """Vidéo YouTube appartenant à une playlist (FK 1-N).

    Le même youtube_id peut exister dans plusieurs playlists (une row par appartenance).
    Au sein d'une playlist : (playlist, youtube_id) est unique.
    """

    YOUTUBE_ID_MAX_LENGTH = 15  # 11 standard, marge pour shorts/futurs formats

    playlist = models.ForeignKey(Playlist, on_delete=models.CASCADE, related_name="videos")
    youtube_id = models.CharField(max_length=YOUTUBE_ID_MAX_LENGTH)
    duration_seconds = models.PositiveIntegerField(help_text="Durée totale de la vidéo")
    title = models.CharField(max_length=200)
    subtitle = models.CharField(max_length=300, blank=True)
    thumbnail_url = models.URLField(max_length=500, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    objects = VideoQuerySet.as_manager()

    class Meta:
        ordering = ("order", "id")
        constraints = (
            models.UniqueConstraint(
                fields=("playlist", "youtube_id"),
                name="streaming_video_unique_youtube_per_playlist",
            ),
        )
        indexes = (models.Index(fields=["playlist", "order"]),)

    def __str__(self) -> str:
        return f"{self.title} ({self.youtube_id})"
