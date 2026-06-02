from catalogs.models import TimeStampedModel, _SluggedModel
from django.db import models


class Creator(_SluggedModel):
    """Auteur YouTube d'une playlist (chaîne, avatar, handle)."""

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    channel_url = models.URLField(max_length=500)
    avatar_url = models.URLField(max_length=500, blank=True)

    class Meta:
        ordering = ("name",)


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
