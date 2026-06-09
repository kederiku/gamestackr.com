"""URL configuration for core project."""

from catalogs.sitemap import sitemap_index_view, sitemap_section_view
from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.decorators.cache import cache_page
from django.views.static import serve
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
    TokenVerifyView,
)

from core.health import liveness, readiness


def _serve_media_with_cache(request, path):
    """Sert les médias en dev avec un Cache-Control long.

    En prod, /media/ est servi par nginx/whitenoise — la config nginx doit
    aussi appliquer `expires 1y; add_header Cache-Control "public, immutable";`
    pour bénéficier du cache navigateur (les paths sont déterministes et les
    rééuploads écrasent au même chemin, donc immutable est sûr).
    """
    response = serve(request, path, document_root=settings.MEDIA_ROOT)
    response["Cache-Control"] = "public, max-age=31536000, immutable"
    return response


def _sentry_debug(request):
    """Force une 500 pour vérifier que Sentry capture bien depuis Passenger.

    Réservé aux superusers (autres → 404, pour que les bots ne voient rien).
    Une fois Sentry validé, on peut laisser cet endpoint en place (zéro coût
    si pas hit, et utile pour re-tester après un changement d'infra)."""
    from django.http import Http404

    if not (request.user.is_authenticated and request.user.is_superuser):
        raise Http404
    division_by_zero = 1 / 0  # noqa: F841 — ce qu'on veut ici
    return None


class _ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_scope = "auth"


class _ThrottledTokenRefreshView(TokenRefreshView):
    throttle_scope = "auth"


class _ThrottledTokenVerifyView(TokenVerifyView):
    throttle_scope = "auth"


urlpatterns = [
    # Health probes : pas de v1/ prefix, pas d'auth — convention LB / monitoring.
    path("health", liveness, name="liveness"),
    path("readiness", readiness, name="readiness"),
    # SEO : sitemap index à la racine + enfants paginés `/sitemap-<section>-<page>.xml`
    # (cf. catalogs/sitemap.py — paginé pour rester sous la limite spec 50k URLs/fichier).
    path("sitemap.xml", sitemap_index_view, name="sitemap"),
    re_path(
        r"^sitemap-(?P<section>[a-z-]+)-(?P<page>\d+)\.xml$",
        sitemap_section_view,
        name="sitemap-section",
    ),
    # Endpoint test Sentry — superuser only (404 sinon). Force une 500 que
    # Sentry doit capturer si le DSN est bien chargé par Passenger.
    path("sentry-debug/", _sentry_debug, name="sentry-debug"),
    # Admin URL paramétrée par env (cf. settings.ADMIN_URL). Default "admin/".
    path(f"{settings.ADMIN_URL}/", admin.site.urls),
    path("v1/auth/token/", _ThrottledTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("v1/auth/token/refresh/", _ThrottledTokenRefreshView.as_view(), name="token_refresh"),
    path("v1/auth/token/verify/", _ThrottledTokenVerifyView.as_view(), name="token_verify"),
    # Schema OpenAPI : introspection complète des ViewSets (cher, ~50ms+ pour
    # ~10 ViewSets). Cache 24h en Redis. Invalidé au reload du process si
    # ViewSets/serializers changent (le wrapper `cache_page` n'utilise pas
    # de signal — acceptable pour un schema essentiellement statique).
    path("v1/schema/", cache_page(86400)(SpectacularAPIView.as_view()), name="schema"),
    path(
        "v1/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    path(
        "v1/redoc/",
        SpectacularRedocView.as_view(url_name="schema"),
        name="redoc",
    ),
    path("v1/", include("users.urls")),
    path("v1/", include("catalogs.urls")),
    path("v1/", include("streaming.urls")),
    path("v1/", include("watch_history.urls")),
    path("v1/", include("favorites.urls")),
    path("v1/", include("legal.urls")),
]

if settings.DEBUG:
    urlpatterns += [
        re_path(r"^media/(?P<path>.*)$", _serve_media_with_cache),
    ]
    # django-silk : profiler /silk/ disponible uniquement quand l'app est
    # installée (ajout conditionnel dans development.py si la dépendance est
    # présente). Test 'silk' in INSTALLED_APPS plutôt qu'un import direct
    # pour éviter une `ImportError` si on retire la dépendance.
    if "silk" in settings.INSTALLED_APPS:
        urlpatterns += [path("silk/", include("silk.urls", namespace="silk"))]
