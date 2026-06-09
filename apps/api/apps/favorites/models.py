from catalogs.models import TimeStampedModel
from django.conf import settings
from django.db import models


class Favorite(TimeStampedModel):
    """Un favori utilisateur — soit un jeu, soit une playlist (exactement un).

    Modèle UNIFIÉ (vs deux tables séparées) : `game` et `playlist` sont nullables
    et une `CheckConstraint` garantit qu'EXACTEMENT une cible est renseignée.

    Unicité par cible : sur MariaDB les NULL sont distincts dans un index unique,
    donc `UniqueConstraint(user, game)` empêche les doublons de favoris-jeu
    (game non-NULL) tout en autorisant N favoris-playlist (game=NULL), et
    réciproquement. Pas besoin d'index partiel (non supporté par MariaDB).

    `related_name="favorites"` côté user (symétrique de WatchSession
    `watch_sessions`) ; `favorited_by` côté Game/Playlist.
    """

    GAME = "game"
    PLAYLIST = "playlist"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="favorites",
    )
    game = models.ForeignKey(
        "catalogs.Game",
        on_delete=models.CASCADE,
        related_name="favorited_by",
        null=True,
        blank=True,
    )
    playlist = models.ForeignKey(
        "streaming.Playlist",
        on_delete=models.CASCADE,
        related_name="favorited_by",
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ("-created_at",)
        constraints = (
            models.UniqueConstraint(fields=("user", "game"), name="favorites_unique_user_game"),
            models.UniqueConstraint(
                fields=("user", "playlist"), name="favorites_unique_user_playlist"
            ),
            # Exactement une cible : (game ET pas playlist) OU (playlist ET pas game).
            models.CheckConstraint(
                name="favorites_exactly_one_target",
                condition=(
                    models.Q(game__isnull=False, playlist__isnull=True)
                    | models.Q(game__isnull=True, playlist__isnull=False)
                ),
            ),
        )
        indexes = (
            # Listing « mes favoris » : WHERE user=X ORDER BY created_at DESC.
            models.Index(fields=["user", "-created_at"]),
        )

    @property
    def kind(self) -> str:
        """`"game"` ou `"playlist"` selon la cible renseignée."""
        return self.GAME if self.game_id is not None else self.PLAYLIST

    def __str__(self) -> str:
        target = self.game_id if self.game_id is not None else self.playlist_id
        return f"{self.user_id} ♥ {self.kind}:{target}"
