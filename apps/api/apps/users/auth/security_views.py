"""Endpoints des flows de sécurité : vérification par code, reset & changement
de mot de passe, 2FA TOTP (setup / confirm / disable / login / recovery codes).

Principes transverses :
- **Anti-énumération** : demander un code (vérification ou reset) répond
  toujours 200, que l'e-mail existe ou non.
- **Codes hashés, usage unique, essais plafonnés** : cf. users/auth/codes.py.
- **Révocation de sessions** : reset et changement de mdp invalident toutes les
  sessions (refresh blacklistés + borne sessions_invalidated_at), cf. sessions.py.
- **2FA jamais contournée** : le reset n'émet aucun token (login suivant rejoue
  l'étape 2FA) ; désactiver/régénérer exige mot de passe + code valide.

⚠️ Docstrings = descriptions OpenAPI publiques : pas de détail de mécanique
sensible (commentaires `#` internes).
"""

import contextlib

import structlog
from django.contrib.auth import get_user_model
from django.core import signing
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers as drf_serializers
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from users.models import EmailCode, TOTPDevice
from users.serializers import (
    EmailCodeInputSerializer,
    EmailInputSerializer,
    PasswordChangeSerializer,
    PasswordResetConfirmSerializer,
    TwoFactorCodeSerializer,
    TwoFactorDisableSerializer,
    TwoFactorLoginSerializer,
    UserSerializer,
)

from .codes import issue_code, verify_code
from .emails import send_password_reset_email, send_verification_code_email
from .pending import read_pending_token, register_attempt
from .sessions import revoke_all_sessions
from .throttling import LoginUsernameRateThrottle
from .totp_service import (
    confirmed_device_for,
    generate_device,
    generate_recovery_codes,
    provisioning_uri,
    qr_png_data_url,
    use_recovery_code,
    verify_totp,
)
from .views import set_auth_cookies

logger = structlog.get_logger(__name__)
User = get_user_model()

# Réponse générique pour les flows anti-énumération (jamais de signal sur
# l'existence d'un compte).
_GENERIC_OK = {"detail": "Si un compte correspond, un e-mail a été envoyé."}
_INVALID_CODE = {"detail": "Code invalide ou expiré."}


def _detail(serializer_name: str):
    return inline_serializer(name=serializer_name, fields={"detail": drf_serializers.CharField()})


# ─── Vérification de compte par code ────────────────────────────────────────
class VerifyEmailRequestView(APIView):
    """Envoie un code de vérification à un compte non encore activé."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_scope = "register"

    @extend_schema(
        request=EmailInputSerializer, responses={200: _detail("VerifyEmailRequestResponse")}
    )
    def post(self, request: Request) -> Response:
        serializer = EmailInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip()
        user = User.objects.filter(email__iexact=email, is_active=False).first()
        if user is not None:
            code = issue_code(user, EmailCode.Purpose.VERIFY_EMAIL)
            with contextlib.suppress(Exception):
                send_verification_code_email(user, code)
        return Response(_GENERIC_OK)


class VerifyEmailConfirmView(APIView):
    """Active un compte via le code reçu par e-mail."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_scope = "auth"

    @extend_schema(request=EmailCodeInputSerializer, responses={200: _detail("VerifyEmailConfirm")})
    def post(self, request: Request) -> Response:
        serializer = EmailCodeInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip()
        user = User.objects.filter(email__iexact=email, is_active=False).first()
        # Réponse identique si l'utilisateur n'existe pas / est déjà actif /
        # code faux : aucun oracle. verify_code consomme le code en cas de succès.
        if user is None or not verify_code(
            user, EmailCode.Purpose.VERIFY_EMAIL, serializer.validated_data["code"]
        ):
            return Response(_INVALID_CODE, status=status.HTTP_400_BAD_REQUEST)
        if not user.is_active:
            user.is_active = True
            user.save(update_fields=("is_active",))
            logger.info("account_verified", user_id=user.id)
        return Response({"detail": "Adresse e-mail vérifiée. Tu peux te connecter."})


# ─── Reset de mot de passe ──────────────────────────────────────────────────
class PasswordResetRequestView(APIView):
    """Envoie un code de réinitialisation de mot de passe."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_scope = "password_reset"

    @extend_schema(request=EmailInputSerializer, responses={200: _detail("PasswordResetRequest")})
    def post(self, request: Request) -> Response:
        serializer = EmailInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip()
        # Comptes actifs uniquement : un compte non vérifié passe par la
        # vérification d'e-mail, pas par le reset.
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is not None:
            code = issue_code(user, EmailCode.Purpose.PASSWORD_RESET)
            with contextlib.suppress(Exception):
                send_password_reset_email(user, code)
        return Response(_GENERIC_OK)


class PasswordResetConfirmView(APIView):
    """Définit un nouveau mot de passe via le code reçu par e-mail.

    N'ouvre PAS de session : après succès, l'utilisateur se reconnecte
    normalement (et repasse par la 2FA si elle est active)."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_scope = "password_reset"

    @extend_schema(
        request=PasswordResetConfirmSerializer, responses={200: _detail("PasswordResetConfirm")}
    )
    def post(self, request: Request) -> Response:
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = User.objects.filter(email__iexact=data["email"].strip(), is_active=True).first()
        if user is None or not verify_code(user, EmailCode.Purpose.PASSWORD_RESET, data["code"]):
            return Response(_INVALID_CODE, status=status.HTTP_400_BAD_REQUEST)
        # Validation force du nouveau mdp APRÈS le code (le code est déjà
        # consommé : un mdp faible ne rouvre pas la fenêtre de brute-force).
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError

        try:
            validate_password(data["new_password"], user=user)
        except DjangoValidationError as exc:
            return Response(
                {"new_password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST
            )
        user.set_password(data["new_password"])
        user.save(update_fields=("password",))
        revoke_all_sessions(user)
        logger.info("password_reset_completed", user_id=user.id)
        return Response({"detail": "Mot de passe réinitialisé. Tu peux te connecter."})


class PasswordChangeView(APIView):
    """Change le mot de passe d'un utilisateur connecté (mot de passe actuel requis)."""

    permission_classes = (IsAuthenticated,)
    throttle_scope = "auth"

    @extend_schema(
        request=PasswordChangeSerializer,
        responses={
            200: inline_serializer(name="PasswordChangeResponse", fields={"user": UserSerializer()})
        },
    )
    def post(self, request: Request) -> Response:
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=("password",))
        # Révoque toutes les sessions (y compris la courante), puis ré-émet la
        # session courante pour le web → l'utilisateur reste connecté ici,
        # déconnecté partout ailleurs. Le mobile (Bearer) doit se reconnecter.
        revoke_all_sessions(user)
        logger.info("password_changed", user_id=user.id)
        response = Response({"user": UserSerializer(user).data})
        if request.COOKIES.get("access_token") or request.COOKIES.get("refresh_token"):
            set_auth_cookies(response, user)
        return response


# ─── 2FA TOTP ───────────────────────────────────────────────────────────────
class TwoFactorSetupView(APIView):
    """Démarre l'activation de la 2FA : retourne le secret + QR à scanner."""

    permission_classes = (IsAuthenticated,)
    throttle_scope = "auth"

    @extend_schema(
        request=None,
        responses={
            200: inline_serializer(
                name="TwoFactorSetup",
                fields={
                    "secret": drf_serializers.CharField(),
                    "provisioning_uri": drf_serializers.CharField(),
                    "qr_png": drf_serializers.CharField(),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        if confirmed_device_for(request.user) is not None:
            return Response(
                {"detail": "La double authentification est déjà active."},
                status=status.HTTP_409_CONFLICT,
            )
        _device, secret = generate_device(request.user)
        uri = provisioning_uri(request.user, secret)
        return Response({"secret": secret, "provisioning_uri": uri, "qr_png": qr_png_data_url(uri)})


class TwoFactorConfirmView(APIView):
    """Confirme l'activation de la 2FA avec un premier code, retourne les codes de secours."""

    permission_classes = (IsAuthenticated,)
    throttle_scope = "auth"

    @extend_schema(
        request=TwoFactorCodeSerializer,
        responses={
            200: inline_serializer(
                name="TwoFactorConfirm",
                fields={
                    "recovery_codes": drf_serializers.ListField(child=drf_serializers.CharField())
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = TwoFactorCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Réauthentification : prouver que c'est bien le titulaire qui active la
        # 2FA (une session volée ne suffit pas à verrouiller le compte).
        if not request.user.check_password(serializer.validated_data["password"]):
            return Response(
                {"detail": "Mot de passe incorrect."}, status=status.HTTP_400_BAD_REQUEST
            )
        device = TOTPDevice.objects.filter(user=request.user, confirmed=False).first()
        if device is None:
            return Response(
                {"detail": "Aucune activation 2FA en attente."}, status=status.HTTP_400_BAD_REQUEST
            )
        if not verify_totp(device, serializer.validated_data["code"]):
            return Response(_INVALID_CODE, status=status.HTTP_400_BAD_REQUEST)
        from django.utils import timezone

        device.confirmed = True
        device.confirmed_at = timezone.now()
        device.save(update_fields=("confirmed", "confirmed_at"))
        codes = generate_recovery_codes(device)
        logger.info("two_factor_enabled", user_id=request.user.id)
        return Response({"recovery_codes": codes})


class TwoFactorDisableView(APIView):
    """Désactive la 2FA (mot de passe + code TOTP ou code de secours requis)."""

    permission_classes = (IsAuthenticated,)
    throttle_scope = "auth"

    @extend_schema(request=TwoFactorDisableSerializer, responses={200: _detail("TwoFactorDisable")})
    def post(self, request: Request) -> Response:
        serializer = TwoFactorDisableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        device = confirmed_device_for(request.user)
        if device is None:
            return Response(
                {"detail": "La double authentification n'est pas active."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not request.user.check_password(data["password"]) or not _second_factor_ok(device, data):
            return Response(
                {"detail": "Mot de passe ou code invalide."}, status=status.HTTP_400_BAD_REQUEST
            )
        device.delete()
        logger.info("two_factor_disabled", user_id=request.user.id)
        return Response({"detail": "Double authentification désactivée."})


class TwoFactorRecoveryRegenerateView(APIView):
    """Régénère les codes de secours (mot de passe + code valide requis)."""

    permission_classes = (IsAuthenticated,)
    throttle_scope = "auth"

    @extend_schema(
        request=TwoFactorDisableSerializer,
        responses={
            200: inline_serializer(
                name="RecoveryRegenerate",
                fields={
                    "recovery_codes": drf_serializers.ListField(child=drf_serializers.CharField())
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = TwoFactorDisableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        device = confirmed_device_for(request.user)
        if device is None:
            return Response(
                {"detail": "La double authentification n'est pas active."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not request.user.check_password(data["password"]) or not _second_factor_ok(device, data):
            return Response(
                {"detail": "Mot de passe ou code invalide."}, status=status.HTTP_400_BAD_REQUEST
            )
        codes = generate_recovery_codes(device)
        logger.info("recovery_codes_regenerated", user_id=request.user.id)
        return Response({"recovery_codes": codes})


class TwoFactorLoginView(APIView):
    """Complète un login en attente de 2FA (code TOTP ou code de secours)."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_scope = "auth"

    def get_throttles(self):
        throttles = super().get_throttles()
        if LoginUsernameRateThrottle.scope in LoginUsernameRateThrottle.THROTTLE_RATES:
            throttles.append(LoginUsernameRateThrottle())
        return throttles

    @extend_schema(
        request=TwoFactorLoginSerializer,
        responses={
            200: inline_serializer(
                name="TwoFactorLoginResponse",
                fields={
                    "user": UserSerializer(required=False),
                    "access": drf_serializers.CharField(required=False),
                    "refresh": drf_serializers.CharField(required=False),
                },
            )
        },
    )
    def post(self, request: Request) -> Response:
        serializer = TwoFactorLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            uid = read_pending_token(data["pending_token"])
        except signing.BadSignature:
            return Response(
                {"detail": "Session expirée, reconnecte-toi."}, status=status.HTTP_401_UNAUTHORIZED
            )
        # Plafond d'essais lié au jeton (le throttle by-username n'a pas
        # d'username ici) : au-delà, le jeton est brûlé.
        if not register_attempt(uid):
            return Response(
                {"detail": "Trop de tentatives, reconnecte-toi."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        user = User.objects.filter(pk=uid, is_active=True).first()
        device = confirmed_device_for(user) if user else None
        if device is None:
            return Response(
                {"detail": "Session expirée, reconnecte-toi."}, status=status.HTTP_401_UNAUTHORIZED
            )
        if not _second_factor_ok(device, data):
            return Response(_INVALID_CODE, status=status.HTTP_400_BAD_REQUEST)

        logger.info("two_factor_login_completed", user_id=user.id)
        if data["mode"] == "web":
            response = Response({"user": UserSerializer(user).data})
            return set_auth_cookies(response, user)
        from rest_framework_simplejwt.tokens import RefreshToken

        refresh = RefreshToken.for_user(user)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh)})


def _second_factor_ok(device, data: dict) -> bool:
    """Valide un code TOTP OU un code de secours selon ce qui est fourni."""
    code = (data.get("code") or "").strip()
    recovery = (data.get("recovery_code") or "").strip()
    if code:
        return verify_totp(device, code)
    if recovery:
        return use_recovery_code(device, recovery)
    return False
