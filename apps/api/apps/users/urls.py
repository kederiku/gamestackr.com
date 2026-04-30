from django.urls import include, path

from .views import MeView

app_name = "users"

urlpatterns = [
    path("me/", MeView.as_view(), name="me"),
    path("auth/web/", include("users.auth.urls")),
]
