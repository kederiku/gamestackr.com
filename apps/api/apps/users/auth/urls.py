from django.urls import path

from .views import WebLoginView, WebLogoutView, WebRefreshView

urlpatterns = [
    path("login/", WebLoginView.as_view(), name="web_login"),
    path("logout/", WebLogoutView.as_view(), name="web_logout"),
    path("refresh/", WebRefreshView.as_view(), name="web_refresh"),
]
