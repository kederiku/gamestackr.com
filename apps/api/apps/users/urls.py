from django.urls import include, path

from .auth.views import RegisterView, ResendVerificationView, VerifyEmailView
from .views import MeView, TermsAcceptanceView, UserDataExportView

app_name = "users"

urlpatterns = [
    path("me/", MeView.as_view(), name="me"),
    path("me/export/", UserDataExportView.as_view(), name="me-export"),
    path("me/terms-acceptance/", TermsAcceptanceView.as_view(), name="me-terms-acceptance"),
    # Inscription publique + vérification d'e-mail — hors `auth/web/` (partagé mobile).
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/verify-email/", VerifyEmailView.as_view(), name="verify-email"),
    path("auth/resend-verification/", ResendVerificationView.as_view(), name="resend-verification"),
    path("auth/web/", include("users.auth.urls")),
]
