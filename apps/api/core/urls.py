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
from users.auth.jwt_serializers import TwoFactorTokenObtainPairSerializer
from users.auth.throttling import LoginUsernameRateThrottle

from core.health import liveness, readiness


def _serve_media_with_cache(request, path):
    """Sert les médias en dev : Cache-Control long + headers de sécurité SVG.

    En prod (o2switch), /media/ est servi directement par Apache (RewriteRule
    du .htaccess géré par deploy/o2switch/deploy.sh, Django n'est pas dans la
    boucle) ; le même script dépose un `media/.htaccess` qui applique les
    mêmes headers de sécurité que cette vue.

    Cache long : les paths sont déterministes et les rééuploads écrasent au
    même chemin, donc immutable est sûr.

    Headers de sécurité : les SVG uploadés ne sont PAS sanitisés (cf.
    catalogs/validators.py — simple sniff `<svg`), donc un SVG avec
    `<script>`/`onload=` servi inline serait une XSS stockée sur ce domaine.
    `Content-Disposition: attachment` fait télécharger le fichier en
    navigation directe au lieu de l'exécuter, SANS casser les `<img src=…>`
    (Content-Disposition est ignoré pour les sous-ressources) ; la CSP
    `default-src 'none'` neutralise tout script si le SVG est malgré tout
    rendu en document. `nosniff` sur tout le dossier en defense-in-depth.
    """
    response = serve(request, path, document_root=settings.MEDIA_ROOT)
    response["Cache-Control"] = "public, max-age=31536000, immutable"
    response["X-Content-Type-Options"] = "nosniff"
    if path.lower().endswith(".svg"):
        response["Content-Disposition"] = "attachment"
        response["Content-Security-Policy"] = "default-src 'none'"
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
    # Throttle `auth` par-IP (5/min) via le scope + throttle par-username
    # (cf. get_throttles) : même protection que WebLoginView. Le serializer
    # SimpleJWT lit `request.data["username"]` (User.USERNAME_FIELD par
    # défaut), exactement le champ que LoginUsernameRateThrottle scope.
    throttle_scope = "auth"
    # Intercepte le cas 2FA AVANT l'émission des tokens (mobile Bearer) :
    # un compte 2FA ne reçoit qu'un pending_token, jamais access/refresh.
    serializer_class = TwoFactorTokenObtainPairSerializer

    def get_throttles(self):
        # Même modèle que WebLoginView (users/auth/views.py) : on conserve les
        # throttles par défaut et on ajoute le throttle par-username uniquement
        # si son rate est configuré, pour rester désactivable en test
        # (DEFAULT_THROTTLE_RATES vide).
        throttles = super().get_throttles()
        if LoginUsernameRateThrottle.scope in LoginUsernameRateThrottle.THROTTLE_RATES:
            throttles.append(LoginUsernameRateThrottle())
        return throttles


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
    path("v1/", include("feedback.urls")),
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
