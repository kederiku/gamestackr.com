from catalogs.models import Game
from django.db import transaction
from django.db.models import Prefetch, QuerySet
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from streaming.models import Playlist, Video

from .models import Favorite
from .pagination import FavoritePagination
from .serializers import (
    FavoriteSerializer,
    FavoriteTargetSerializer,
    FavoriteToggleResponseSerializer,
)

# Relations lues par GameListSerializer (genres, assets, releases.platform,
# age_ratings). Source de vérité : streaming/services.py `_GAME_LIST_RELATIONS`
# (dupliqué ici — les deux apps rendent un Game via GameListSerializer et doivent
# prefetch exactement ces relations sinon N+1).
_GAME_LIST_RELATIONS = (
    "genres",
    "assets",
    "releases__platform",
    "age_ratings__age_rating__organization",
)


class FavoriteViewSet(
    mixins.ListModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Favoris de l'utilisateur courant — jeux ET playlists (modèle unifié).

    Toutes les routes sont scopées à `request.user` (pas d'accès inter-comptes) :
      - `GET    /v1/me/favorites/`          → list (filterable ?type=game|playlist)
      - `POST   /v1/me/favorites/toggle/`   → toggle d'une cible {type, id} → {favorited}
      - `DELETE /v1/me/favorites/<id>/`     → supprime un favori (par pk, page favoris)
      - `DELETE /v1/me/favorites/clear/`    → purge (optionnel ?type=)
      - `POST   /v1/me/favorites/bulk/`     → migration localStorage anonyme au login

    Les boutons (lecteur/hero) utilisent `toggle` (pas besoin de connaître le pk).
    La page favoris utilise `list` + `destroy`. `bulk` est tolérant : un item
    devenu invalide (jeu dépublié / playlist masquée) est ignoré, pas d'échec global.
    """

    # `queryset` minimal pour l'introspection routeur/schéma (drf-spectacular
    # dérive le modèle + le type du path param `id` depuis là). Le queryset réel,
    # scopé à `request.user`, vit dans get_queryset() (qui ne peut pas tourner à
    # la génération du schéma : request.user y est AnonymousUser).
    queryset = Favorite.objects.none()
    serializer_class = FavoriteSerializer
    permission_classes = (IsAuthenticated,)
    pagination_class = FavoritePagination

    def _base_queryset(self) -> QuerySet[Favorite]:
        """Queryset scopé user + toutes les jointures de sérialisation (zéro N+1).

        `game` et `playlist` (avec son game/creator + 1ʳᵉ vidéo) sont préfetchés
        pour rendre les cards directement. Les prefetch `game__*` / `playlist__*`
        sont skip proprement sur les rows où la cible est NULL.
        """
        ordered_videos = Video.objects.order_by("order", "id")
        return (
            Favorite.objects.filter(user=self.request.user)
            .select_related("game", "playlist", "playlist__game", "playlist__creator")
            .prefetch_related(
                *(f"game__{rel}" for rel in _GAME_LIST_RELATIONS),
                *(f"playlist__game__{rel}" for rel in _GAME_LIST_RELATIONS),
                Prefetch("playlist__videos", queryset=ordered_videos, to_attr="ordered_videos"),
            )
            .order_by("-created_at")
        )

    def get_queryset(self) -> QuerySet[Favorite]:
        qs = self._base_queryset()
        type_ = self.request.query_params.get("type")
        if type_ == Favorite.GAME:
            qs = qs.filter(game__isnull=False)
        elif type_ == Favorite.PLAYLIST:
            qs = qs.filter(playlist__isnull=False)
        return qs

    def _resolve_target(self, type_: str, target_id: int) -> dict | None:
        """Résout `{type, id}` en kwargs de lookup (`{"game": <Game>}` ou
        `{"playlist": <Playlist>}`), en appliquant les filtres de visibilité
        (jeu publié, playlist visible). Retourne `None` si introuvable."""
        if type_ == Favorite.GAME:
            game = Game.objects.published().filter(pk=target_id).first()
            return {"game": game} if game is not None else None
        playlist = Playlist.objects.filter(pk=target_id, is_visible=True).first()
        return {"playlist": playlist} if playlist is not None else None

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "type",
                str,
                enum=[Favorite.GAME, Favorite.PLAYLIST],
                description="Filtre par type de favori (jeu ou playlist).",
            )
        ]
    )
    def list(self, request: Request, *args, **kwargs) -> Response:
        return super().list(request, *args, **kwargs)

    @extend_schema(
        request=FavoriteTargetSerializer,
        responses=FavoriteToggleResponseSerializer,
        description=(
            "Toggle d'un favori pour la cible `{type, id}`. Crée le favori s'il "
            "n'existe pas (→ `favorited: true`, `id`), le supprime sinon "
            "(→ `favorited: false`). Idempotent par appel. Utilisé par les boutons "
            "« Ajouter à ma file » (playlist) et « Sauvegarder » (jeu)."
        ),
    )
    @action(detail=False, methods=["post"], url_path="toggle")
    def toggle(self, request: Request) -> Response:
        payload = FavoriteTargetSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        lookup = self._resolve_target(payload.validated_data["type"], payload.validated_data["id"])
        if lookup is None:
            raise NotFound("Cible introuvable ou non disponible.")
        existing = Favorite.objects.filter(user=request.user, **lookup).first()
        if existing is not None:
            existing.delete()
            return Response({"favorited": False, "id": None})
        favorite, _ = Favorite.objects.get_or_create(user=request.user, **lookup)
        return Response({"favorited": True, "id": favorite.id}, status=status.HTTP_201_CREATED)

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "type",
                str,
                enum=[Favorite.GAME, Favorite.PLAYLIST],
                description="Restreint la purge à un type (sinon tous les favoris).",
            )
        ],
        responses={204: None},
        description="Supprime tous les favoris de l'utilisateur (optionnellement filtré par type).",
    )
    @action(detail=False, methods=["delete"], url_path="clear")
    def clear(self, request: Request) -> Response:
        qs = Favorite.objects.filter(user=request.user)
        type_ = request.query_params.get("type")
        if type_ == Favorite.GAME:
            qs = qs.filter(game__isnull=False)
        elif type_ == Favorite.PLAYLIST:
            qs = qs.filter(playlist__isnull=False)
        qs.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(
        request=FavoriteTargetSerializer(many=True),
        responses=FavoriteSerializer(many=True),
        description=(
            "Upsert en lot — migre les favoris localStorage du visiteur anonyme "
            "dans le compte au login. Tout-ou-rien atomique ; les items devenus "
            "invalides (jeu dépublié / playlist masquée) sont ignorés silencieusement."
        ),
    )
    @action(detail=False, methods=["post"], url_path="bulk")
    def bulk(self, request: Request) -> Response:
        payload = FavoriteTargetSerializer(data=request.data, many=True)
        payload.is_valid(raise_exception=True)
        favorite_ids: list[int] = []
        with transaction.atomic():
            for item in payload.validated_data:
                lookup = self._resolve_target(item["type"], item["id"])
                if lookup is None:
                    continue
                favorite, _ = Favorite.objects.get_or_create(user=request.user, **lookup)
                favorite_ids.append(favorite.id)
        favorites = self._base_queryset().filter(id__in=favorite_ids)
        return Response(FavoriteSerializer(favorites, many=True, context={"request": request}).data)
