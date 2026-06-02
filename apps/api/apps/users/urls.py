from django.urls import include, path

from .auth.views import RegisterView
from .views import MeView, TermsAcceptanceView, UserDataExportView

app_name = "users"

urlpatterns = [
    path("me/", MeView.as_view(), name="me"),
    path("me/export/", UserDataExportView.as_view(), name="me-export"),
    path("me/terms-acceptance/", TermsAcceptanceView.as_view(), name="me-terms-acceptance"),
    # Inscription publique — hors du namespace `auth/web/` car partagée mobile.
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/web/", include("users.auth.urls")),
]
