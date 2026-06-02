"""Endpoints d'authentification : inscription publique + flux web (cookies httpOnly)."""

import contextlib

import structlog
from django.conf import settings
from django.contrib.auth import authenticate
from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings as jwt_settings
from rest_framework_simplejwt.tokens import RefreshToken
from users.serializers import RegisterSerializer, UserSerializer
from users.services import record_initial_consent
from users.utils import get_client_ip

from .cookie_auth import ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME
from .throttling import LoginUsernameRateThrottle

logger = structlog.get_logger(__name__)


class RegisterView(APIView):
    """`POST /v1/auth/register/` — inscription publique (web + mobile).

    Crée un utilisateur standard (jamais staff/superuser, cf. RegisterSerializer
    + create_user) et enregistre le consentement actif (CGU + confidentialité)
    dans la même transaction. Ne pose ni cookie ni token : le client enchaîne
    le login existant (auto-login) avec les mêmes identifiants, ce qui réutilise
    toute la logique de transport (cookies web / Bearer mobile).
    """

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_scope = "register"

    @extend_schema(request=RegisterSerializer, responses={201: UserSerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            user = serializer.save()
            record_initial_consent(user, ip=get_client_ip(request))
        logger.info("account_registered", user_id=user.id)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


def _cookie_kwargs(max_age: int) -> dict:
    """Options de cookie communes : httpOnly + SameSite=Lax + Secure en prod."""
    return {
        "httponly": True,
        "secure": not settings.DEBUG,
        "samesite": "Lax",
        "max_age": max_age,
        "path": "/",
    }


class LoginInputSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)


class WebLoginView(APIView):
    """POST /v1/auth/web/login/ — set cookies access+refresh, retourne le user."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    # Throttle `auth` par-IP (5/min) hérité des DEFAULT_THROTTLE_CLASSES via le
    # scope. On y ajoute (cf. get_throttles) un throttle par-username pour
    # borner le brute-force ciblé/distribué d'un compte précis. 429 si l'un OU
    # l'autre déclenche.
    throttle_scope = "auth"

    def get_throttles(self):
        # Conserve les throttles par défaut (ScopedRateThrottle `auth`, etc. —
        # vides en settings de test). On ajoute le throttle par-username
        # uniquement si son rate est configuré, pour rester désactivable comme
        # les autres en test (DEFAULT_THROTTLE_RATES vide).
        throttles = super().get_throttles()
        if LoginUsernameRateThrottle.scope in LoginUsernameRateThrottle.THROTTLE_RATES:
            throttles.append(LoginUsernameRateThrottle())
        return throttles

    def post(self, request):
        serializer = LoginInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = authenticate(
            request,
            username=serializer.validated_data["username"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            return Response(
                {"detail": "Identifiants invalides."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        refresh = RefreshToken.for_user(user)
        access = refresh.access_token

        response = Response({"user": UserSerializer(user).data}, status=status.HTTP_200_OK)
        response.set_cookie(
            ACCESS_COOKIE_NAME,
            str(access),
            **_cookie_kwargs(int(access.lifetime.total_seconds())),
        )
        response.set_cookie(
            REFRESH_COOKIE_NAME,
            str(refresh),
            **_cookie_kwargs(int(refresh.lifetime.total_seconds())),
        )
        return response


class WebLogoutView(APIView):
    """POST /v1/auth/web/logout/ — blacklist refresh + clear les cookies."""

    permission_classes = (IsAuthenticated,)
    throttle_scope = "auth"

    def post(self, request):
        refresh_token = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if refresh_token:
            # Token déjà invalide → on continue (objectif = effacer les cookies).
            with contextlib.suppress(TokenError):
                RefreshToken(refresh_token).blacklist()

        response = Response(status=status.HTTP_204_NO_CONTENT)
        response.delete_cookie(ACCESS_COOKIE_NAME, path="/")
        response.delete_cookie(REFRESH_COOKIE_NAME, path="/")
        return response


class WebRefreshView(APIView):
    """POST /v1/auth/web/refresh/ — utilise le cookie refresh pour rafraîchir l'access."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_scope = "auth"

    def post(self, request):
        refresh_token = request.COOKIES.get(REFRESH_COOKIE_NAME)
        if not refresh_token:
            return Response(
                {"detail": "Refresh token manquant."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            refresh = RefreshToken(refresh_token)
        except TokenError:
            # Sans `authentication_classes`, DRF traduit InvalidToken en 403
            # (pas de WWW-Authenticate à émettre). On retourne 401 manuellement
            # pour cohérence avec le cas "no cookie" et la sémantique HTTP.
            return Response(
                {"detail": "Refresh token invalide ou expiré."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        new_access = refresh.access_token
        response = Response({"ok": True}, status=status.HTTP_200_OK)
        response.set_cookie(
            ACCESS_COOKIE_NAME,
            str(new_access),
            **_cookie_kwargs(int(new_access.lifetime.total_seconds())),
        )

        # Si rotation de refresh activée, on émet aussi un nouveau refresh
        if jwt_settings.ROTATE_REFRESH_TOKENS:
            if jwt_settings.BLACKLIST_AFTER_ROTATION:
                with contextlib.suppress(AttributeError):
                    refresh.blacklist()
            refresh.set_jti()
            refresh.set_exp()
            refresh.set_iat()
            response.set_cookie(
                REFRESH_COOKIE_NAME,
                str(refresh),
                **_cookie_kwargs(int(refresh.lifetime.total_seconds())),
            )

        return response
