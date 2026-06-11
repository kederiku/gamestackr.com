from django.urls import include, path

from .auth.security_views import (
    PasswordChangeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    TwoFactorConfirmView,
    TwoFactorDisableView,
    TwoFactorLoginView,
    TwoFactorRecoveryRegenerateView,
    TwoFactorSetupView,
    VerifyEmailConfirmView,
    VerifyEmailRequestView,
)
from .auth.views import RegisterView, ResendVerificationView, VerifyEmailView
from .views import MeView, TermsAcceptanceView, UserDataExportView

app_name = "users"

urlpatterns = [
    path("me/", MeView.as_view(), name="me"),
    path("me/export/", UserDataExportView.as_view(), name="me-export"),
    path("me/terms-acceptance/", TermsAcceptanceView.as_view(), name="me-terms-acceptance"),
    # Inscription publique + vérification d'e-mail — hors `auth/web/` (partagé mobile).
    path("auth/register/", RegisterView.as_view(), name="register"),
    # Vérification de compte par CODE (remplace le lien). L'ancien endpoint
    # token reste exposé (déprécié) le temps que les liens en circulation expirent.
    path(
        "auth/verify-email/request/", VerifyEmailRequestView.as_view(), name="verify-email-request"
    ),
    path(
        "auth/verify-email/confirm/", VerifyEmailConfirmView.as_view(), name="verify-email-confirm"
    ),
    path("auth/verify-email/", VerifyEmailView.as_view(), name="verify-email"),
    path("auth/resend-verification/", ResendVerificationView.as_view(), name="resend-verification"),
    # Mot de passe : reset par code (public) + changement (connecté).
    path(
        "auth/password/reset/request/",
        PasswordResetRequestView.as_view(),
        name="password-reset-request",
    ),
    path(
        "auth/password/reset/confirm/",
        PasswordResetConfirmView.as_view(),
        name="password-reset-confirm",
    ),
    path("auth/password/change/", PasswordChangeView.as_view(), name="password-change"),
    # 2FA TOTP.
    path("auth/2fa/setup/", TwoFactorSetupView.as_view(), name="2fa-setup"),
    path("auth/2fa/confirm/", TwoFactorConfirmView.as_view(), name="2fa-confirm"),
    path("auth/2fa/disable/", TwoFactorDisableView.as_view(), name="2fa-disable"),
    path(
        "auth/2fa/recovery-codes/regenerate/",
        TwoFactorRecoveryRegenerateView.as_view(),
        name="2fa-recovery-regenerate",
    ),
    path("auth/2fa/login/", TwoFactorLoginView.as_view(), name="2fa-login"),
    path("auth/web/", include("users.auth.urls")),
]
