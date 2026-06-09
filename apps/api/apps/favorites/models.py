from catalogs.models import TimeStampedModel
from django.conf import settings
from django.db import models


class Favorite(TimeStampedModel):
    """Un favori utilisateur — soit un jeu, soit une vidéo (exactement un).

    Modèle UNIFIÉ : `game` et `video` sont nullables et une `CheckConstraint`
    garantit qu'EXACTEMENT une cible est renseignée. Une « vidéo » = un épisode
    précis d'un Let's Play (`streaming.Video`) — c'est l'unité que l'utilisateur
    sauvegarde depuis le lecteur (« Ajouter à ma file »), pas la playlist entière.

    Unicité par cible : sur MariaDB les NULL sont distincts dans un index unique,
    donc `UniqueConstraint(user, game)` empêche les doublons de favoris-jeu
    (game non-NULL) tout en autorisant N favoris-vidéo (game=NULL), et
    réciproquement. Pas besoin d'index partiel (non supporté par MariaDB).

    `related_name="favorites"` côté user ; `favorited_by` côté Game/Video.
    """

    GAME = "game"
    VIDEO = "video"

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
    video = models.ForeignKey(
        "streaming.Video",
        on_delete=models.CASCADE,
        related_name="favorited_by",
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ("-created_at",)
        constraints = (
            models.UniqueConstraint(fields=("user", "game"), name="favorites_unique_user_game"),
            models.UniqueConstraint(fields=("user", "video"), name="favorites_unique_user_video"),
            # Exactement une cible : (game ET pas video) OU (video ET pas game).
            models.CheckConstraint(
                name="favorites_exactly_one_target",
                condition=(
                    models.Q(game__isnull=False, video__isnull=True)
                    | models.Q(game__isnull=True, video__isnull=False)
                ),
            ),
        )
        indexes = (
            # Listing « mes favoris » : WHERE user=X ORDER BY created_at DESC.
            models.Index(fields=["user", "-created_at"]),
        )

    @property
    def kind(self) -> str:
        """`"game"` ou `"video"` selon la cible renseignée."""
        return self.GAME if self.game_id is not None else self.VIDEO

    def __str__(self) -> str:
        target = self.game_id if self.game_id is not None else self.video_id
        return f"{self.user_id} ♥ {self.kind}:{target}"
