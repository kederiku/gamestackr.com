import contextlib

import structlog
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify
from drf_spectacular.utils import extend_schema
from favorites.models import Favorite
from favorites.serializers import FavoriteExportSerializer
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from watch_history.models import WatchSession
from watch_history.serializers import WatchSessionExportSerializer

from .auth.cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME
from .models import TermsAcceptance
from .serializers import (
    AccountDeletionSerializer,
    TermsAcceptanceInputSerializer,
    TermsAcceptanceSerializer,
    UserExportSerializer,
    UserSerializer,
    UserUpdateSerializer,
)
from .utils import get_client_ip

logger = structlog.get_logger(__name__)


class MeView(APIView):
    """Compte de l'utilisateur courant : consultation, rectification, effacement.

    - `GET`    → profil (RGPD art. 15, vue résumée).
    - `PATCH`  → rectification (RGPD art. 16) — nom/prénom/e-mail.
    - `DELETE` → effacement du compte (RGPD art. 17) après confirmation par
      mot de passe. Aussi requis par Apple/Google pour la publication des apps.
    """

    permission_classes = (IsAuthenticated,)

    def get_throttles(self):
        # Scope dédié, très strict, uniquement sur la suppression. ScopedRate
        # Throttle (présent dans DEFAULT_THROTTLE_CLASSES) lit `throttle_scope`
        # à la volée ; en tests les throttle classes sont vides → no-op.
        if self.request.method == "DELETE":
            self.throttle_scope = "account_deletion"
        return super().get_throttles()

    @extend_schema(responses=UserSerializer)
    def get(self, request: Request) -> Response:
        return Response(UserSerializer(request.user).data)

    @extend_schema(request=UserUpdateSerializer, responses=UserSerializer)
    def patch(self, request: Request) -> Response:
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user).data)

    @extend_schema(request=AccountDeletionSerializer, responses={204: None})
    def delete(self, request: Request) -> Response:
        serializer = AccountDeletionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user

        # Confirmation par mot de passe (anti-suppression via cookie/token volé).
        # On ne l'exige que si le compte a un mot de passe utilisable (future
        # social-login : `has_usable_password()` serait False).
        if user.has_usable_password() and not user.check_password(
            serializer.validated_data["password"]
        ):
            return Response(
                {"password": ["Mot de passe incorrect."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user_id = user.id
        with transaction.atomic():
            # Révoque toutes les sessions : blacklist chaque refresh émis pour
            # cet user (couvre web cookie + Bearer mobile, pas seulement la
            # session courante). `OutstandingToken.user` est SET_NULL → après
            # le delete, les lignes restantes ne portent plus de PII.
            for outstanding in OutstandingToken.objects.filter(user=user):
                with contextlib.suppress(TokenError):
                    BlacklistedToken.objects.get_or_create(token=outstanding)
            # CASCADE supprime les WatchSession + TermsAcceptance liés.
            user.delete()

        logger.info("account_deleted", user_id=user_id)

        response = Response(status=status.HTTP_204_NO_CONTENT)
        # Web : efface les cookies httpOnly. Sans effet côté mobile (Bearer).
        response.delete_cookie(ACCESS_COOKIE_NAME, path="/")
        response.delete_cookie(REFRESH_COOKIE_NAME, path="/")
        return response


class _UserDataExportResponseSerializer(serializers.Serializer):
    """Schéma de réponse de l'export (documentation OpenAPI / gen-types)."""

    export_version = serializers.CharField()
    generated_at = serializers.DateTimeField()
    profile = UserExportSerializer()
    watch_sessions = WatchSessionExportSerializer(many=True)
    favorites = FavoriteExportSerializer(many=True)
    terms_acceptances = TermsAcceptanceSerializer(many=True)


class UserDataExportView(APIView):
    """`GET /v1/me/export/` — export RGPD complet (art. 15 accès + art. 20 portabilité).

    Renvoie un JSON téléchargeable (Content-Disposition: attachment) couvrant
    le profil + l'historique de visionnage + les preuves de consentement.
    Synchrone : le volume par utilisateur est faible (quelques dizaines de
    sessions au plus) — pas besoin d'asynchrone.
    """

    permission_classes = (IsAuthenticated,)
    throttle_scope = "data_export"

    @extend_schema(responses=_UserDataExportResponseSerializer)
    def get(self, request: Request) -> Response:
        user = request.user
        sessions = (
            WatchSession.objects.filter(user=user)
            .select_related(
                "video__playlist__game",
                "video__playlist__creator",
            )
            .order_by("-updated_at")
        )
        acceptances = TermsAcceptance.objects.filter(user=user)
        favorites = (
            Favorite.objects.filter(user=user)
            .select_related("game", "playlist")
            .order_by("-created_at")
        )

        payload = {
            "export_version": "1",
            "generated_at": timezone.now().isoformat(),
            "profile": UserExportSerializer(user).data,
            "watch_sessions": WatchSessionExportSerializer(sessions, many=True).data,
            "favorites": FavoriteExportSerializer(favorites, many=True).data,
            "terms_acceptances": TermsAcceptanceSerializer(acceptances, many=True).data,
        }

        response = Response(payload)
        filename = (
            f"gamestackr-export-{slugify(user.username) or user.id}-{timezone.now():%Y-%m-%d}.json"
        )
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response


class TermsAcceptanceView(APIView):
    """`POST /v1/me/terms-acceptance/` — enregistre l'acceptation d'un document (art. 7).

    Idempotent : get_or_create sur (user, document_type, version). Capture l'IP
    comme preuve. Utilisé au login pour rattraper une nouvelle version de CGU /
    politique de confidentialité.
    """

    permission_classes = (IsAuthenticated,)

    @extend_schema(request=TermsAcceptanceInputSerializer, responses=TermsAcceptanceSerializer)
    def post(self, request: Request) -> Response:
        serializer = TermsAcceptanceInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        acceptance, created = TermsAcceptance.objects.get_or_create(
            user=request.user,
            document_type=serializer.validated_data["document_type"],
            version=serializer.validated_data["version"],
            defaults={"ip_address": get_client_ip(request)},
        )
        return Response(
            TermsAcceptanceSerializer(acceptance).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )
