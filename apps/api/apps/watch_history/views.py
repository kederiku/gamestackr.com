from django.db import transaction
from django.db.models import QuerySet
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response

from .models import WatchSession
from .pagination import WatchSessionPagination
from .serializers import WatchSessionBulkItemSerializer, WatchSessionSerializer

_TRUE_VALUES = frozenset({"true", "1", "yes"})
_FALSE_VALUES = frozenset({"false", "0", "no"})


class WatchSessionViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Sessions de visionnage de l'utilisateur courant.

    Toutes les routes sont scopées à `request.user` — il n'y a pas d'accès
    croisé inter-comptes. Le pattern :
      - `GET /v1/me/watch-sessions/`           → list (filterable ?completed=, ?playlist=)
      - `POST /v1/me/watch-sessions/`          → upsert (update_or_create par video)
      - `DELETE /v1/me/watch-sessions/<id>/`   → supprime la session
      - `POST /v1/me/watch-sessions/bulk/`     → batch upsert (migration localStorage)

    L'upsert (POST) accepte `{video_id, progress_seconds}` et fait
    `update_or_create` — pas besoin de PATCH séparé. Le client tape le même
    endpoint à chaque flush du player. `completed` est recalculé serveur-side.
    """

    serializer_class = WatchSessionSerializer
    permission_classes = (IsAuthenticated,)
    pagination_class = WatchSessionPagination

    def _base_queryset(self) -> QuerySet[WatchSession]:
        """Queryset scopé user + toutes les jointures de sérialisation.

        Réutilisé par `get_queryset` (list), `create` et `bulk` pour servir une
        réponse sans N+1 (`total_episodes` lit `playlist.videos.all()`).
        """
        return (
            WatchSession.objects.filter(user=self.request.user)
            .select_related(
                "video",
                "video__playlist",
                "video__playlist__game",
                "video__playlist__creator",
            )
            .prefetch_related("video__playlist__videos")
        )

    def get_queryset(self) -> QuerySet[WatchSession]:
        qs = self._base_queryset().order_by("-updated_at")
        # Filtres simples (pas besoin de django-filter pour 2 champs).
        completed = self.request.query_params.get("completed")
        if completed is not None:
            # On n'applique le filtre que pour une valeur booléenne reconnue —
            # une valeur inconnue (ex: "garbage") ne doit pas silencieusement
            # se résoudre en `completed=False`.
            normalized = completed.lower()
            if normalized in _TRUE_VALUES:
                qs = qs.filter(completed=True)
            elif normalized in _FALSE_VALUES:
                qs = qs.filter(completed=False)
        playlist = self.request.query_params.get("playlist")
        if playlist is not None:
            # `?playlist=abc` ferait planter l'ORM (int('abc') → ValueError →
            # 500). On ne filtre que sur un entier valide ; un param non
            # numérique ne renvoie aucune session plutôt que de crasher.
            qs = qs.filter(video__playlist_id=int(playlist)) if playlist.isdigit() else qs.none()
        return qs

    @extend_schema(
        parameters=[
            OpenApiParameter("completed", bool, description="Filtre les sessions terminées."),
            OpenApiParameter(
                "playlist", int, description="Filtre par playlist (via la vidéo liée)."
            ),
        ]
    )
    def list(self, request: Request, *args, **kwargs) -> Response:
        return super().list(request, *args, **kwargs)

    def create(self, request: Request, *args, **kwargs) -> Response:
        """Upsert d'une session — `update_or_create` par (user, video)."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        video = serializer.validated_data["video"]
        # `progress_seconds` est exposé en FloatField pour accepter
        # `YT.Player.getCurrentTime()` côté client — on tronque en int pour
        # le stockage (PositiveIntegerField).
        progress_seconds = int(serializer.validated_data["progress_seconds"])
        # Préserve la progress existante si le client envoie 0 — cas typique :
        # remount du lecteur qui ré-ouvre la session sans connaître encore la
        # position antérieure (le snapshot initial est toujours envoyé avec
        # `progress=0`). Sans ce garde, on écraserait 30s lus par 0 et la
        # reprise via `seekTo` ne fonctionnerait jamais. Le même garde existe
        # côté localStorage (cf. `useLocalContinueWatching.add`).
        if progress_seconds == 0:
            existing = (
                WatchSession.objects.filter(user=request.user, video=video)
                .only("progress_seconds")
                .first()
            )
            if existing and existing.progress_seconds > 0:
                progress_seconds = existing.progress_seconds
        session, created = WatchSession.objects.update_or_create(
            user=request.user,
            video=video,
            defaults={"progress_seconds": progress_seconds},
        )
        # Recalcul du flag « complétée » + écriture seulement si changement
        # (évite un update inutile sur les playthroughs longs : un flush à 50%
        # n'a aucune raison de toucher le `completed`).
        was_completed = session.completed
        session.recompute_completed()
        if session.completed != was_completed:
            session.save(update_fields=("completed",))
        # Re-fetch avec les jointures : `update_or_create` ne précharge pas les
        # relations, la sérialisation déclencherait sinon ~4 requêtes par flush
        # (endpoint appelé en boucle par le player).
        session = self._base_queryset().get(pk=session.pk)
        response_serializer = self.get_serializer(session)
        return Response(
            response_serializer.data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @extend_schema(
        responses={204: None},
        description=(
            "Supprime TOUTES les sessions de visionnage de l'utilisateur "
            "courant. Idempotent (clear sur un compte vide → 204). Utilisé "
            "par le bouton « Effacer tout l'historique » de la page "
            "`/profile/history`. Pas de soft-delete : c'est une purge "
            "définitive — l'user est censé confirmer côté UI."
        ),
    )
    @action(detail=False, methods=["delete"], url_path="clear")
    def clear(self, request: Request) -> Response:
        WatchSession.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(
        responses=WatchSessionSerializer,
        description=(
            "Reset explicite d'une session : `progress_seconds=0` et "
            "`completed=False`. Permet à l'user de relancer une vidéo depuis "
            "le début (UI : option « Recommencer du début » du menu kebab "
            "d'une card « Continue à regarder »). Diffère d'un POST upsert "
            "avec `progress=0` qui PRÉSERVE l'existant — ici l'intention est "
            "de purger explicitement."
        ),
    )
    @action(detail=True, methods=["post"], url_path="reset")
    def reset(self, request: Request, pk: int | None = None) -> Response:
        session = self.get_object()
        session.progress_seconds = 0
        session.completed = False
        session.save(update_fields=("progress_seconds", "completed", "updated_at"))
        return Response(self.get_serializer(session).data)

    @extend_schema(
        responses=WatchSessionSerializer(many=True),
        description=(
            "Sessions « Continue à regarder » de l'user, dédoublonnées par "
            "playlist : pour chaque série où l'user a au moins une vidéo "
            "non terminée, on retourne UNIQUEMENT celle avec l'épisode le "
            "plus élevé (max `video.order`). L'ordre du résultat suit le "
            "`updated_at` de la session retenue (les playlists récemment "
            "touchées en tête). Cap à 10 playlists — au-delà l'UI doit pousser "
            "vers une page d'historique complet."
        ),
    )
    @action(detail=False, methods=["get"], url_path="continue", pagination_class=None)
    def continue_(self, request: Request) -> Response:
        # On récupère TOUTES les sessions non-completed de l'user (in-memory
        # group-by car MariaDB n'a pas de `DISTINCT ON`). Borne haute :
        # ~quelques dizaines de sessions par user — coût négligeable.
        sessions = list(
            WatchSession.objects.filter(user=request.user, completed=False)
            .select_related(
                "video",
                "video__playlist",
                "video__playlist__game",
                "video__playlist__creator",
            )
            .prefetch_related("video__playlist__videos")
            .order_by("-updated_at")
        )
        best_by_playlist: dict[int, WatchSession] = {}
        # `first_seen_idx` capture la position d'apparition la plus récente
        # par playlist dans l'ordre `-updated_at` — utilisé pour préserver
        # ce tri dans le résultat final.
        first_seen_idx: dict[int, int] = {}
        for idx, session in enumerate(sessions):
            pid = session.video.playlist_id
            if pid not in first_seen_idx:
                first_seen_idx[pid] = idx
            existing = best_by_playlist.get(pid)
            if existing is None or session.video.order > existing.video.order:
                best_by_playlist[pid] = session
        result = sorted(
            best_by_playlist.values(),
            key=lambda s: first_seen_idx[s.video.playlist_id],
        )[:10]
        serializer = WatchSessionSerializer(result, many=True, context={"request": request})
        return Response(serializer.data)

    @extend_schema(
        request=WatchSessionBulkItemSerializer(many=True),
        responses=WatchSessionSerializer(many=True),
        description=(
            "Upsert en lot — utilisé au login pour migrer l'historique "
            "localStorage du visiteur anonyme dans le compte qui vient de "
            "se connecter."
        ),
    )
    @action(detail=False, methods=["post"], url_path="bulk")
    def bulk(self, request: Request) -> Response:
        serializer = WatchSessionBulkItemSerializer(data=request.data, many=True)
        serializer.is_valid(raise_exception=True)
        session_ids: list[int] = []
        # Transaction : la migration localStorage→compte est tout-ou-rien. Sans
        # atomic, une erreur DB à mi-boucle (deadlock, connexion perdue)
        # laisserait un historique partiellement importé (état incohérent).
        with transaction.atomic():
            for item in serializer.validated_data:
                video = item["video_id"]  # `PrimaryKeyRelatedField` → instance Video
                progress_seconds = int(item["progress_seconds"])
                # Idem `create` : préserve la progress existante si le payload
                # bulk envoie 0 pour une vidéo qu'on a déjà tracké côté serveur.
                if progress_seconds == 0:
                    existing = (
                        WatchSession.objects.filter(user=request.user, video=video)
                        .only("progress_seconds")
                        .first()
                    )
                    if existing and existing.progress_seconds > 0:
                        progress_seconds = existing.progress_seconds
                session, _ = WatchSession.objects.update_or_create(
                    user=request.user,
                    video=video,
                    defaults={"progress_seconds": progress_seconds},
                )
                was_completed = session.completed
                session.recompute_completed()
                if session.completed != was_completed:
                    session.save(update_fields=("completed",))
                session_ids.append(session.id)
        # Re-fetch avec jointures pour sérialiser sans N+1 (chaque session lit
        # game/creator/playlist + `total_episodes` via les vidéos préfetchées).
        sessions = self._base_queryset().filter(id__in=session_ids).order_by("-updated_at")
        return Response(
            WatchSessionSerializer(sessions, many=True, context={"request": request}).data
        )
