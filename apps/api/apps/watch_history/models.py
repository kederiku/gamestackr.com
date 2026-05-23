from django.conf import settings
from django.db import models

# Fraction de la durée totale au-delà de laquelle la vidéo est considérée
# « vue en entier ». 95% — laisse passer les outros, les coupures de fin de
# session par YouTube, etc., sans exiger d'avoir tenu jusqu'à la dernière
# seconde. Aligné avec la convention YouTube/Netflix.
COMPLETION_THRESHOLD = 0.95


class WatchSession(models.Model):
    """Progression d'un utilisateur sur une vidéo d'une playlist.

    Une row par (user, video). `progress_seconds` est mis à jour à chaque
    flush du player (cf. VideoEmbed onProgress, ≈ toutes les 5s). `completed`
    est dérivé puis stocké explicitement pour permettre des indexes/filtres
    rapides (« continue à regarder » exclut les complétées, « indicateur vu »
    fait un IN (...) sur les youtube_id par playlist).
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="watch_sessions",
    )
    video = models.ForeignKey(
        "streaming.Video",
        on_delete=models.CASCADE,
        related_name="watch_sessions",
    )
    progress_seconds = models.PositiveIntegerField(default=0)
    completed = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = (
            models.UniqueConstraint(
                fields=("user", "video"),
                name="watch_history_unique_user_video",
            ),
        )
        ordering = ("-updated_at",)
        indexes = (
            # Pattern principal : « continue à regarder » de cet user = top 10
            # des dernières sessions en cours, triées par updated_at desc.
            models.Index(fields=["user", "-updated_at"]),
            # Lookup des completed pour une playlist (indicateur « vu » sur les
            # listes) — filtre `user` + jointure `video.playlist_id`.
            models.Index(fields=["user", "completed"]),
            # Composite pour l'action `continue/` (WHERE user=X AND completed=
            # FALSE ORDER BY updated_at DESC) + la page « Mon historique »
            # avec filtre `?completed=`. Les 2 indexes précédents seuls forcent
            # un Sort sur updated_at après filtre — celui-ci est covering pour
            # le order-by, qui devient un Index Scan direct.
            models.Index(
                fields=["user", "completed", "-updated_at"],
                name="wh_user_completed_upd_idx",
            ),
        )

    def __str__(self) -> str:
        return f"{self.user_id} → {self.video_id} ({self.progress_seconds}s)"

    def recompute_completed(self) -> None:
        """Recalcule `completed` à partir de `progress_seconds` et de la durée
        de la vidéo liée. À appeler avant `save()` quand `progress_seconds`
        a été modifié — exposé en méthode pour qu'un test puisse le forcer.

        On NE redescend PAS un completed=True à False si l'user "scrub" en
        arrière : une vidéo vue est marquée vue, même si l'user revisionne
        une partie. Sinon l'indicateur "vu" sauterait quand l'user relance
        une vidéo terminée.
        """
        duration = self.video.duration_seconds
        if duration <= 0:
            return
        ratio = self.progress_seconds / duration
        if ratio >= COMPLETION_THRESHOLD:
            self.completed = True
