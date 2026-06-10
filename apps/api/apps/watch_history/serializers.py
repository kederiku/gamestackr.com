from rest_framework import serializers
from streaming.models import Video

from .models import WatchSession

# Borne haute de `progress_seconds`. La colonne est un PositiveIntegerField
# (INT UNSIGNED, max 4 294 967 295) avec sql_mode strict : une valeur démesurée
# (ex: payload localStorage corrompu envoyé en bulk) lèverait un DataError → 500.
# 24 h couvre largement la plus longue vidéo ; au-delà, on rejette en 400.
MAX_PROGRESS_SECONDS = 86_400


def _video_id_field(**kwargs) -> serializers.PrimaryKeyRelatedField:
    """Champ `video_id` partagé (WatchSessionSerializer + bulk).

    Restreint aux vidéos de playlists visibles : sans ce filtre, un user
    connaissant l'id d'une vidéo d'une playlist masquée (is_visible=False)
    pouvait créer une session dessus et en lire game/creator/playlist —
    cohérent avec le filtrage de tous les endpoints streaming.
    """
    return serializers.PrimaryKeyRelatedField(queryset=Video.objects.visible(), **kwargs)


class WatchSessionSerializer(serializers.ModelSerializer):
    """Serializer principal — exposition d'une session enrichie.

    On aplatit ici tout ce dont le client a besoin pour rendre la card
    « Continue à regarder » sans re-fetcher (titre vidéo, thumbnail, créateur,
    jeu, numéro d'épisode). C'est volontairement aligné avec le shape
    `ContinueWatchingEntry` côté front, pour que le hook `useContinueWatching`
    puisse swap localStorage ↔ API en gardant la même surface.
    À l'écriture, on accepte uniquement `video_id` + `progress_seconds` —
    `completed` est dérivé côté serveur (cf. `WatchSession.recompute_completed`).
    """

    # Restreint aux vidéos de playlists visibles — cf. `_video_id_field`.
    video_id = _video_id_field(source="video", write_only=True)
    # Le YouTube IFrame Player API renvoie `getCurrentTime()` en flottant
    # (ex: 6.939036). Le `PositiveIntegerField` côté model rejetterait un
    # float (-> 400). On override le serializer pour accepter un float côté
    # write et le coercer en int — `completed` est calculé sur l'entier.
    progress_seconds = serializers.FloatField(min_value=0, max_value=MAX_PROGRESS_SECONDS)
    # Exposé en read pour permettre au client de réutiliser cette session
    # via `useUpsertWatchSession` (qui attend `video_id` en POST) lors d'un
    # `updateProgress` — sans avoir à re-fetcher la playlist pour retrouver
    # l'id Django de la vidéo.
    video_pk = serializers.IntegerField(source="video.id", read_only=True)
    # Champs aplatis pour rendu direct côté client — toutes ces relations sont
    # déjà jointes par `select_related` dans le ViewSet (zero query additionnelle).
    youtube_id = serializers.CharField(source="video.youtube_id", read_only=True)
    playlist_id = serializers.IntegerField(source="video.playlist_id", read_only=True)
    video_title = serializers.CharField(source="video.title", read_only=True)
    video_thumbnail = serializers.CharField(source="video.thumbnail_url", read_only=True)
    duration_seconds = serializers.IntegerField(source="video.duration_seconds", read_only=True)
    # `ep_num` = index 1-based dans la playlist. On expose `video.order + 1` ;
    # pour les playlists où plusieurs vidéos ont le même `order=0` (cas legacy)
    # le client peut toujours résoudre via la liste complète. Suffit pour le
    # rendu du badge "EP NN".
    ep_num = serializers.SerializerMethodField()
    total_episodes = serializers.SerializerMethodField()
    game_slug = serializers.CharField(source="video.playlist.game.slug", read_only=True)
    game_name = serializers.CharField(source="video.playlist.game.name", read_only=True)
    creator_name = serializers.CharField(source="video.playlist.creator.name", read_only=True)
    creator_slug = serializers.CharField(source="video.playlist.creator.slug", read_only=True)
    creator_avatar_url = serializers.CharField(
        source="video.playlist.creator.avatar_url", read_only=True, allow_blank=True
    )

    class Meta:
        model = WatchSession
        fields = (
            "id",
            "video_id",
            "video_pk",
            "youtube_id",
            "playlist_id",
            "video_title",
            "video_thumbnail",
            "duration_seconds",
            "ep_num",
            "total_episodes",
            "game_slug",
            "game_name",
            "creator_name",
            "creator_slug",
            "creator_avatar_url",
            "progress_seconds",
            "completed",
            "updated_at",
        )
        read_only_fields = ("id", "completed", "updated_at")

    def get_ep_num(self, obj: WatchSession) -> int:
        # `order` est PositiveSmallIntegerField (default 0) → 1-based pour l'UI.
        return (obj.video.order or 0) + 1

    def get_total_episodes(self, obj: WatchSession) -> int:
        # `playlist.videos.all()` doit être prefetché par la vue (`prefetch_related
        # ("video__playlist__videos")`) — sinon 1 query par session.
        return len(obj.video.playlist.videos.all())


class WatchSessionExportSerializer(serializers.ModelSerializer):
    """Serializer d'export RGPD (art. 15/20) — donnée brute possédée par l'user.

    Volontairement distinct de `WatchSessionSerializer` : on n'a pas besoin du
    rendu enrichi « Continue à regarder » (ep_num/total_episodes dépendent d'un
    `prefetch_related` lourd). Ici on expose les champs bruts + quelques jointures
    lisibles (`select_related` suffit, zéro N+1), pour un export complet et
    portable sans coût de requête.
    """

    video_pk = serializers.IntegerField(source="video.id", read_only=True)
    youtube_id = serializers.CharField(source="video.youtube_id", read_only=True)
    video_title = serializers.CharField(source="video.title", read_only=True)
    game_name = serializers.CharField(source="video.playlist.game.name", read_only=True)
    creator_name = serializers.CharField(source="video.playlist.creator.name", read_only=True)

    class Meta:
        model = WatchSession
        fields = (
            "video_pk",
            "youtube_id",
            "video_title",
            "game_name",
            "creator_name",
            "progress_seconds",
            "completed",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields


class WatchSessionBulkItemSerializer(serializers.Serializer):
    """Item du payload `bulk` — upload localStorage anonyme au login.

    Pas d'unicité validée ici : c'est `update_or_create` côté view qui dédoublonne
    par (user, video). On accepte juste `video_id` + `progress_seconds`.
    """

    # Restreint aux vidéos de playlists visibles — cf. `_video_id_field` :
    # pas d'écriture de session sur une vidéo de playlist masquée.
    video_id = _video_id_field()
    # Idem `WatchSessionSerializer.progress_seconds` : accepte un float et le
    # coerce en int dans la view (le model est `PositiveIntegerField`).
    progress_seconds = serializers.FloatField(min_value=0, max_value=MAX_PROGRESS_SECONDS)
