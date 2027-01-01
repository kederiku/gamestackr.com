"""
Settings communs à tous les environnements.
Doc Django : https://docs.djangoproject.com/en/5.2/ref/settings/
"""

import sys
from datetime import timedelta
from pathlib import Path

import environ
import structlog
from django.urls import reverse_lazy

BASE_DIR = Path(__file__).resolve().parent.parent.parent

sys.path.insert(0, str(BASE_DIR / "apps"))

env = environ.Env(
    DJANGO_DEBUG=(bool, False),
    DJANGO_ALLOWED_HOSTS=(list, []),
    CORS_ALLOWED_ORIGINS=(list, []),
    FRONTEND_URL=(str, "https://gamestackr.com"),
)

environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("DJANGO_SECRET_KEY")
DEBUG = env("DJANGO_DEBUG")
ALLOWED_HOSTS = env("DJANGO_ALLOWED_HOSTS")

# URL absolue du site web — utilisée pour générer les URLs canoniques du
# sitemap.xml et des Open Graph côté serveur. Override via env FRONTEND_URL
# en preview/staging.
FRONTEND_URL = env("FRONTEND_URL")

# URL publique de l'API (ex: https://api.gamestackr.com) — sert à construire
# des liens absolus vers l'admin dans les emails de notification feedback.
# Vide par défaut : les liens restent relatifs (utilisables comme repère).
API_PUBLIC_URL = env.str("API_PUBLIC_URL", default="")

# Secret partagé serveur SSR (web) ↔ API : le serveur de rendu first-party joint
# `X-Render-Token: <ce token>` → exempté du throttle (cf. core/throttling.py).
# Vide par défaut = exemption inactive (le public n'est jamais exempté).
RENDER_BYPASS_TOKEN = env("RENDER_BYPASS_TOKEN", default="")

# E-mail — backend SMTP par défaut (dev override en console, test en locmem).
# Config transactionnelle (vérification d'adresse à l'inscription) via env
# (cPanel/o2switch). Pas de secret en dur.
EMAIL_BACKEND = env.str("EMAIL_BACKEND", default="django.core.mail.backends.smtp.EmailBackend")
EMAIL_HOST = env.str("EMAIL_HOST", default="")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_HOST_USER = env.str("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env.str("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
# SSL implicite (SMTPS, port 465) — mutuellement exclusif avec EMAIL_USE_TLS
# (STARTTLS, port 587). Doit être câblé ici sinon un `EMAIL_USE_SSL=True` du
# .env est ignoré et Django se connecte en clair sur un port qui attend du TLS.
EMAIL_USE_SSL = env.bool("EMAIL_USE_SSL", default=False)
# Borne l'appel SMTP synchrone (l'envoi de l'e-mail de vérification se fait dans
# le thread de la requête d'inscription) : sans timeout, une connexion SMTP qui
# pend fait pendre la requête. 10 s suffisent largement.
EMAIL_TIMEOUT = env.int("EMAIL_TIMEOUT", default=10)
DEFAULT_FROM_EMAIL = env.str("DEFAULT_FROM_EMAIL", default="Gamestackr <no-reply@gamestackr.com>")

# Durée de validité (secondes) du lien de vérification d'e-mail — 3 jours.
# DÉPRÉCIÉ : la vérification passe désormais par code (cf. EMAIL_CODE_*) ;
# conservé le temps que les liens déjà envoyés expirent.
EMAIL_VERIFICATION_MAX_AGE = 60 * 60 * 24 * 3

# Codes à 6 chiffres envoyés par e-mail (vérification de compte, reset mot de
# passe — cf. users/auth/codes.py) : TTL court + essais plafonnés (OWASP ASVS).
EMAIL_CODE_TTL_SECONDS = 60 * 15
EMAIL_CODE_MAX_ATTEMPTS = 5

# Login 2FA en deux temps (cf. users/auth/pending.py) : TTL du jeton éphémère
# émis après le mot de passe, et plafond d'essais de code TOTP/recovery par
# jeton (au-delà : re-prouver le mot de passe).
TWO_FACTOR_PENDING_TTL_SECONDS = 60 * 5
TWO_FACTOR_MAX_ATTEMPTS = 5

# Clé de chiffrement au repos des secrets TOTP (users/auth/totp_service.py).
# Vide → dérivée de SECRET_KEY. ⚠️ Dans ce cas, une rotation de SECRET_KEY
# rend tous les secrets TOTP illisibles (re-enrollment 2FA forcé pour tous) :
# poser une clé dédiée en prod pour découpler les deux rotations.
TOTP_ENCRYPTION_KEY = env.str("TOTP_ENCRYPTION_KEY", default="")

# Destinataire des notifications de feedback (contact + signalements, cf.
# apps/feedback/notifications.py). Vide par défaut = notifications désactivées
# (les objets restent visibles dans l'admin, source de vérité du traitement).
FEEDBACK_NOTIFICATION_EMAIL = env.str("FEEDBACK_NOTIFICATION_EMAIL", default="")

# Time-trap anti-spam des formulaires publics (cf. apps/feedback/spam.py) :
# âge minimal d'un token signé avant acceptation du POST (un humain met
# plusieurs secondes à remplir un formulaire ; les clients attendent ce délai
# avant de POSTer — miroir FEEDBACK_FORM_MIN_AGE_MS dans packages/constants)
# et TTL max (un token moissonné ne sert pas indéfiniment).
FEEDBACK_FORM_TOKEN_MIN_AGE = 3
FEEDBACK_FORM_TOKEN_MAX_AGE = 60 * 60 * 2

# Clé API YouTube Data v3 utilisée par l'admin pour pré-générer les Video
# d'une Playlist (cf. apps/streaming/youtube.py). Vide → bouton désactivé.
YOUTUBE_API_KEY = env("YOUTUBE_API_KEY", default="")

# URL de base de l'admin (sans / initial ni final). Permet de "cacher" l'admin
# derrière un path non-deviné en prod (defense in depth contre les bots qui
# scannent /admin/). Override via DJANGO_ADMIN_URL en prod (cPanel env var).
# Ex: DJANGO_ADMIN_URL="manage-7f3a9b2c"
# ⚠️ Si tu changes cette valeur en prod, mets aussi à jour le bloc .htaccess
# (cf. deploy/o2switch/deploy.sh) si tu y avais un Require/Deny ciblant /admin/.
ADMIN_URL = env.str("DJANGO_ADMIN_URL", default="admin")

# `unfold` et ses contribs DOIVENT précéder `django.contrib.admin` pour que les
# templates du thème soient résolus en priorité. Aucun modèle DB ajouté par unfold.
DJANGO_APPS = [
    "unfold",
    "unfold.contrib.filters",
    "unfold.contrib.forms",
    "unfold.contrib.inlines",
    "unfold.contrib.import_export",
    "unfold.contrib.simple_history",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    "drf_spectacular_sidecar",
    "corsheaders",
    "django_filters",
    "django_structlog",
    "import_export",
    "simple_history",
]

LOCAL_APPS: list[str] = [
    "users",
    "catalogs",
    "streaming",
    "watch_history",
    "favorites",
    "legal",
    "feedback",
]

# Doit être listé en DERNIER d'INSTALLED_APPS (cf. doc django-cleanup).
CLEANUP_APP = ["django_cleanup.apps.CleanupConfig"]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS + CLEANUP_APP

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # GZip après Security : compresse toutes les réponses > 200B sur les
    # listes JSON (releases nested = ~70-80% réduction). Auto-injecte
    # `Vary: Accept-Encoding`. Les payloads ici n'incluent pas de secret
    # côté body (auth = cookies httpOnly / Bearer header), donc le risque
    # BREACH est négligeable.
    "django.middleware.gzip.GZipMiddleware",
    "django_structlog.middlewares.RequestMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.http.ConditionalGetMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    # simple_history : doit être APRÈS AuthenticationMiddleware pour avoir
    # `request.user` disponible (sinon les enregistrements historiques sont
    # créés avec history_user=NULL → on perd la traçabilité du "qui").
    "simple_history.middleware.HistoryRequestMiddleware",
]

ROOT_URLCONF = "core.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        # `apps/api/templates` : héberge les overrides admin (dashboard, custom
        # change_form). DIRS prime sur APP_DIRS pour la résolution.
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "core.wsgi.application"
ASGI_APPLICATION = "core.asgi.application"

DATABASES = {"default": env.db("DATABASE_URL")}
# Persistent connections : évite l'overhead open/close MySQL (10-50ms/req)
# en gardant chaque connexion 10 min et en validant qu'elle est toujours
# vivante avant de la réutiliser. Override-able via env si profil différent.
DATABASES["default"]["CONN_MAX_AGE"] = env.int("DJANGO_CONN_MAX_AGE", default=600)
DATABASES["default"]["CONN_HEALTH_CHECKS"] = True
# MariaDB/MySQL : utf8mb4 (emoji + caractères 4 octets) et sql_mode strict
# (cohérent avec Postgres : refus des troncatures et zéros invalides).
if DATABASES["default"].get("ENGINE") == "django.db.backends.mysql":
    DATABASES["default"].setdefault("OPTIONS", {})
    DATABASES["default"]["OPTIONS"].update(
        {
            "charset": "utf8mb4",
            "init_command": "SET sql_mode='STRICT_TRANS_TABLES'",
        }
    )

# ----- Upload limits -----
# Bornes explicites au lieu des defaults Django (2.5 MB / 2.5 MB / illimité)
# pour borner DoS / RAM / parsing temps. À ajuster si des assets plus gros
# arrivent légitimement (cover 4K, etc.).
DATA_UPLOAD_MAX_MEMORY_SIZE = env.int("DJANGO_DATA_UPLOAD_MAX", default=5 * 1024 * 1024)
FILE_UPLOAD_MAX_MEMORY_SIZE = env.int("DJANGO_FILE_UPLOAD_MAX", default=10 * 1024 * 1024)
DATA_UPLOAD_MAX_NUMBER_FIELDS = 1000

# ----- Asset processing pipeline -----
# "sync" (default) : la génération des variantes WebP/AVIF + blurhash s'effectue
# inline dans `_AbstractImageAsset.save()`. OK pour dev/tests/petit volume.
# "async" : save() marque `variants_status=PENDING` et rend la main au client ;
# le cron `process_pending_assets` (cf. management command) régénère hors-bande.
# Recommandé en prod o2switch (Passenger) avec un cron `*/1 * * * *` qui exécute
# `python manage.py process_pending_assets --batch-size=10 --max-runtime=50`.
ASSETS_PROCESSING_MODE = env.str("ASSETS_PROCESSING_MODE", default="sync")

# Cache Redis. Backend par défaut utilisé par DRF (throttle storage), les
# `cache.set/get` low-level, et les futurs items qui veulent un store partagé
# cross-process.
#
# REDIS_URL accepte deux schemes (avec ou sans password — `:` avant le
# password est obligatoire, Redis < 6 n'a pas de username) :
#   - `redis://host:port/db`                (TCP sans auth, défaut Docker dev)
#   - `redis://:password@host:port/db`      (TCP avec auth, o2switch prod)
#   - `unix:///path/to/sock?db=0`           (socket sans auth)
#   - `unix://:password@/path/to/sock?db=0` (socket avec auth)
# Si le password contient `@`, `:`, `/`, `?`, `#`, `+`, espace : URL-encoder.
# Format UUID (`xxxxxxxx-xxxx-...`) = déjà URL-safe, pas d'encoding requis.
#
# Override settings.test : `LocMemCache` pour isoler les tests (cf. settings/test.py).
REDIS_URL = env.str("REDIS_URL", default="redis://localhost:6379/0")
CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": REDIS_URL,
        "OPTIONS": {
            "CLIENT_CLASS": "django_redis.client.DefaultClient",
        },
        # 5 min — couvre la durée typique des throttle windows et caches list.
        # Surchargé par appel `cache.set(key, value, timeout=...)` quand besoin.
        "TIMEOUT": 300,
        "KEY_PREFIX": "gamestackr",
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "fr-fr"
TIME_ZONE = "Europe/Paris"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
# Slash initial obligatoire : sans, `obj.image.url` renvoie un path relatif
# (`media/...`) que `request.build_absolute_uri` résout par rapport à la requête
# (`/v1/games/.../`) au lieu de la racine — les URLs deviennent cassées.
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ----- Sentry (error tracking) -----
# DSN absent → Sentry désactivé (dev/CI). Set SENTRY_DSN pour l'activer en
# preview/staging/prod via cPanel → Setup Python App → Environment Variables.
# `traces_sample_rate=0` par défaut : pas de transactions APM (peut être bruité
# / coûteux en plan gratuit Sentry — 100 transactions/mois). À monter à 0.01
# (1%) si on veut du sampling de perf monitoring.
SENTRY_DSN = env.str("SENTRY_DSN", default="")
if SENTRY_DSN:
    import logging
    import tomllib

    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration
    from sentry_sdk.integrations.httpx import HttpxIntegration
    from sentry_sdk.integrations.logging import LoggingIntegration
    from sentry_sdk.integrations.redis import RedisIntegration

    # Critique sur le plan gratuit (5 000 events/mois) : on drop les classes
    # d'erreurs garanties bruyantes :
    # - Http404 : bots qui scannent /admin/, /wp-admin/, /.env, etc.
    # - DisallowedHost : Host header attacks
    # - SuspiciousOperation : famille Django qui couvre les attaques générales
    # - BrokenPipeError / ConnectionResetError : client qui ferme avant la fin
    #   de la réponse (très commun avec mobile networks). Pas un bug serveur.
    # Si tu débugs un vrai 404 : check directement les logs Passenger.
    _SENTRY_IGNORED_EXCEPTIONS = (
        "Http404",
        "DisallowedHost",
        "SuspiciousOperation",
        "BrokenPipeError",
        "ConnectionResetError",
    )

    def _resolve_release() -> str | None:
        """Source la release dans cet ordre :
        1. SENTRY_RELEASE env var (override explicite)
        2. Fichier .release écrit par deploy.sh à chaque rsync (SHA git court)
        3. None → Sentry n'attache pas de release tag (acceptable en dev/CI).
        """
        explicit = env.str("SENTRY_RELEASE", default="")
        if explicit:
            return explicit
        release_file = BASE_DIR / ".release"
        if release_file.is_file():
            return release_file.read_text(encoding="utf-8").strip() or None
        return None

    def _resolve_app_version() -> str:
        """Lit `version` depuis pyproject.toml. Cached one-shot au boot."""
        try:
            with open(BASE_DIR / "pyproject.toml", "rb") as f:
                return tomllib.load(f).get("project", {}).get("version", "unknown")
        except (OSError, tomllib.TOMLDecodeError):
            return "unknown"

    _APP_VERSION = _resolve_app_version()

    def _sentry_before_send(event, hint):
        # 1) Filtrer les exceptions bruyantes (bots, client disconnect, etc.)
        if "exc_info" in hint:
            exc_type = hint["exc_info"][0]
            if exc_type and exc_type.__name__ in _SENTRY_IGNORED_EXCEPTIONS:
                return None
        # 2) Drop les transactions sur les health probes (bruit monitoring LB).
        if event.get("type") == "transaction":
            url = event.get("request", {}).get("url", "")
            if url.endswith("/health") or url.endswith("/readiness"):
                return None
        # 3) Bridge structlog contextvars → Sentry tags. Permet de filtrer un
        # event Sentry par `request_id` et de retrouver les logs JSON Passenger
        # correspondants (corrélation cross-system gratuite).
        try:
            import structlog as _structlog

            ctx = _structlog.contextvars.get_contextvars()
        except Exception:
            ctx = {}
        tags = event.setdefault("tags", {})
        tags["app_version"] = _APP_VERSION
        for key in ("request_id", "user_id"):
            if ctx.get(key) is not None:
                tags[key] = str(ctx[key])
        return event

    sentry_sdk.init(
        dsn=SENTRY_DSN,
        integrations=[
            DjangoIntegration(),
            # Breadcrumbs depuis tous les logs INFO+ (utile pour reconstituer
            # le contexte avant un crash : « avant l'erreur, on a logué A puis
            # B... »). `event_level=None` pour ne PAS créer un event Sentry à
            # chaque ERROR log : les vraies exceptions remontent déjà via
            # DjangoIntegration, sinon double-counting.
            LoggingIntegration(level=logging.INFO, event_level=None),
            # Auto-instrumente le client redis-py (utilisé par django-redis).
            # Les hits/miss/errors apparaissent comme breadcrumbs avant un
            # crash → utile pour spotter une panne Redis silencieuse.
            RedisIntegration(),
            # Auto-instrumente httpx (utilisé par apps/streaming/youtube.py).
            # Les erreurs upstream YouTube API deviennent visibles sans
            # logging custom.
            HttpxIntegration(),
        ],
        environment=env.str("SENTRY_ENVIRONMENT", default="development"),
        release=_resolve_release(),
        traces_sample_rate=env.float("SENTRY_TRACES_SAMPLE_RATE", default=0.0),
        # Anti-PII : pas d'IP, cookies, headers user-agent identifiables
        # envoyés. Conforme RGPD par défaut.
        send_default_pii=False,
        # Plan gratuit : chaque session HTTP serait comptée comme un envoi
        # supplémentaire (release health). On désactive — pas utilisé.
        auto_session_tracking=False,
        # Default 100 ; on baisse à 50 pour économiser la bande passante par
        # event sans perdre le contexte récent (les anciens breadcrumbs sont
        # rarement utiles pour débugger un crash récent).
        max_breadcrumbs=50,
        before_send=_sentry_before_send,
    )

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ("users.auth.cookie_auth.JWTCookieAuthentication",),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_FILTER_BACKENDS": ("django_filters.rest_framework.DjangoFilterBackend",),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    # Variantes "Exempt*" : throttle normal pour le public, mais exemption du
    # serveur SSR first-party (header X-Render-Token == RENDER_BYPASS_TOKEN).
    # Cf. core/throttling.py.
    "DEFAULT_THROTTLE_CLASSES": (
        "core.throttling.ExemptAnonRateThrottle",
        "core.throttling.ExemptUserRateThrottle",
        "core.throttling.ExemptScopedRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/min",
        "user": "200/min",
        "auth": "5/min",
        # Login par username visé (toutes IP confondues) : borne le brute-force
        # ciblé/distribué d'un compte précis, en complément du `auth` par-IP.
        "login_username": "10/min",
        # Endpoints recherche (`/v1/games/?search=`) : `LIKE '%term%'` non
        # indexable, coût DB ~10x une list standard. Borne inférieure aux
        # taux user/anon pour limiter l'abuse (scraping, brute force).
        "search": "30/min",
        # Création de compte publique : borne basse anti-spam / création
        # massive de comptes (RGPD : minimisation + sécurité).
        "register": "5/min",
        # Reset de mot de passe (demande = envoi d'e-mail, confirmation =
        # essai de code) : borne horaire par IP. Le plafond d'essais par code
        # (EMAIL_CODE_MAX_ATTEMPTS, porté en DB) borne le brute-force
        # distribué indépendamment de l'IP.
        "password_reset": "10/hour",
        # Droits RGPD sensibles/coûteux : suppression de compte et export de
        # données. Volontairement très bas — ce sont des actions ponctuelles.
        "account_deletion": "3/min",
        "data_export": "3/min",
        # Soumissions publiques anonymes (page contact + signalements) : borne
        # horaire basse anti-spam, en complément du honeypot + time-trap
        # (cf. apps/feedback/spam.py). Jamais exemptées SSR (POST).
        "contact": "5/hour",
        "report": "10/hour",
    },
}

SPECTACULAR_SETTINGS = {
    "TITLE": "Gamestackr Core API",
    "DESCRIPTION": "API backend pour gamestackr.com",
    "VERSION": "0.1.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "SWAGGER_UI_DIST": "SIDECAR",
    "SWAGGER_UI_FAVICON_HREF": "SIDECAR",
    "REDOC_DIST": "SIDECAR",
    "COMPONENT_SPLIT_REQUEST": True,
    # Deux champs `category` distincts (Game vs Report) : sans override,
    # spectacular résout la collision en suffixant par hash (Category3dcEnum…),
    # ce qui RENOMME l'enum historique CategoryEnum et casse les consommateurs
    # TS (gameLabels.ts & co). On fige les deux noms explicitement.
    # NB : chemin de CLASSE (TextChoices), pas `.choices` — deep_import_string
    # ne résout pas l'attribut du metaclass enum (testé : retourne falsy).
    "ENUM_NAME_OVERRIDES": {
        "CategoryEnum": "catalogs.models.Game.Category",
        "ReportCategoryEnum": "feedback.models.Report.Category",
        "CompanyStatusEnum": "catalogs.models.Company.Status",
        "GameStatusEnum": "catalogs.models.Game.Status",
        "GameReleaseStatusEnum": "catalogs.models.GameRelease.Status",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

CORS_ALLOWED_ORIGINS = env("CORS_ALLOWED_ORIGINS")
CORS_ALLOW_CREDENTIALS = True

# --- Unfold admin theme (https://unfoldadmin.com/) ---
# Aucune migration DB. Pour personnaliser les libellés / icônes / dashboard, voir
# `core.admin.dashboard`. Les icônes utilisent les Material Symbols
# (https://fonts.google.com/icons).
UNFOLD = {
    "SITE_TITLE": "Gamestackr Admin",
    "SITE_HEADER": "Gamestackr",
    "SITE_SUBHEADER": "Back-office catalog & streaming",
    "SITE_SYMBOL": "stadia_controller",
    "SHOW_HISTORY": True,
    "SHOW_VIEW_ON_SITE": True,
    "SHOW_BACK_BUTTON": True,
    "THEME": None,  # None = respect du pref user (light/dark/system)
    "BORDER_RADIUS": "8px",
    "DASHBOARD_CALLBACK": "core.admin.dashboard.dashboard_callback",
    "SIDEBAR": {
        "show_search": True,
        "show_all_applications": False,
        "navigation": [
            {
                "title": "Catalog",
                "separator": True,
                "items": [
                    {
                        "title": "Jeux",
                        "icon": "videogame_asset",
                        "link": reverse_lazy("admin:catalogs_game_changelist"),
                    },
                    {
                        "title": "Releases",
                        "icon": "rocket_launch",
                        "link": reverse_lazy("admin:catalogs_gamerelease_changelist"),
                    },
                    {
                        "title": "Companies",
                        "icon": "business",
                        "link": reverse_lazy("admin:catalogs_company_changelist"),
                    },
                    {
                        "title": "Genres",
                        "icon": "category",
                        "link": reverse_lazy("admin:catalogs_genre_changelist"),
                    },
                    {
                        "title": "Franchises",
                        "icon": "auto_stories",
                        "link": reverse_lazy("admin:catalogs_franchise_changelist"),
                    },
                    {
                        "title": "Tags",
                        "icon": "sell",
                        "link": reverse_lazy("admin:catalogs_tag_changelist"),
                    },
                    {
                        "title": "Plateformes",
                        "icon": "memory",
                        "link": reverse_lazy("admin:catalogs_platform_changelist"),
                    },
                    {
                        "title": "Noms alternatifs",
                        "icon": "translate",
                        "link": reverse_lazy("admin:catalogs_gamealternativename_changelist"),
                    },
                ],
            },
            {
                "title": "Médias",
                "separator": True,
                "items": [
                    {
                        "title": "Assets jeux",
                        "icon": "image",
                        "link": reverse_lazy("admin:catalogs_asset_changelist"),
                    },
                    {
                        "title": "Jaquettes (Release covers)",
                        "icon": "collections",
                        "link": reverse_lazy("admin:catalogs_releaseasset_changelist"),
                    },
                ],
            },
            {
                "title": "Streaming",
                "separator": True,
                "items": [
                    {
                        "title": "Créateurs",
                        "icon": "person_pin",
                        "link": reverse_lazy("admin:streaming_creator_changelist"),
                    },
                    {
                        "title": "Playlists",
                        "icon": "playlist_play",
                        "link": reverse_lazy("admin:streaming_playlist_changelist"),
                    },
                    {
                        "title": "Vidéos",
                        "icon": "smart_display",
                        "link": reverse_lazy("admin:streaming_video_changelist"),
                    },
                ],
            },
            {
                "title": "Géographie",
                "separator": True,
                "items": [
                    {
                        "title": "Pays",
                        "icon": "flag",
                        "link": reverse_lazy("admin:catalogs_country_changelist"),
                    },
                    {
                        "title": "Groupes régionaux",
                        "icon": "public",
                        "link": reverse_lazy("admin:catalogs_regiongroup_changelist"),
                    },
                ],
            },
            {
                "title": "Classifications PEGI/ESRB",
                "separator": True,
                "items": [
                    {
                        "title": "Organismes",
                        "icon": "verified",
                        "link": reverse_lazy("admin:catalogs_ratingorganization_changelist"),
                    },
                    {
                        "title": "Age ratings",
                        "icon": "shield_person",
                        "link": reverse_lazy("admin:catalogs_agerating_changelist"),
                    },
                    {
                        "title": "Descripteurs de contenu",
                        "icon": "warning",
                        "link": reverse_lazy("admin:catalogs_contentdescriptor_changelist"),
                    },
                ],
            },
            {
                "title": "Utilisateurs & accès",
                "separator": True,
                "items": [
                    {
                        "title": "Utilisateurs",
                        "icon": "group",
                        "link": reverse_lazy("admin:auth_user_changelist"),
                    },
                    {
                        "title": "Groupes",
                        "icon": "groups",
                        "link": reverse_lazy("admin:auth_group_changelist"),
                    },
                ],
            },
            {
                "title": "Légal & RGPD",
                "separator": True,
                "items": [
                    {
                        "title": "Documents légaux",
                        "icon": "gavel",
                        "link": reverse_lazy("admin:legal_legaldocument_changelist"),
                        # Admin réservé aux superusers → on masque le lien sinon
                        # (le clic aboutirait à un 403). Cf. LegalDocumentAdmin.
                        "permission": lambda request: request.user.is_superuser,
                    },
                    {
                        "title": "Variables légales",
                        "icon": "data_object",
                        "link": reverse_lazy("admin:legal_legalvariable_changelist"),
                        "permission": lambda request: request.user.is_superuser,
                    },
                    {
                        "title": "Consentements",
                        "icon": "fact_check",
                        "link": reverse_lazy("admin:users_termsacceptance_changelist"),
                    },
                ],
            },
        ],
    },
}

# --- Logging structuré (structlog) ---
# Stdlib logging produit du JSON via ProcessorFormatter ; structlog ajoute
# automatiquement le request_id grâce au middleware django_structlog.

_shared_processors = [
    structlog.contextvars.merge_contextvars,
    structlog.stdlib.add_logger_name,
    structlog.stdlib.add_log_level,
    structlog.processors.TimeStamper(fmt="iso"),
    structlog.processors.StackInfoRenderer(),
    structlog.processors.format_exc_info,
]

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "json": {
            "()": structlog.stdlib.ProcessorFormatter,
            "processor": structlog.processors.JSONRenderer(),
            "foreign_pre_chain": _shared_processors,
        },
        "console": {
            "()": structlog.stdlib.ProcessorFormatter,
            "processor": structlog.dev.ConsoleRenderer(colors=True),
            "foreign_pre_chain": _shared_processors,
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "console" if DEBUG else "json",
        },
    },
    "root": {
        "handlers": ["console"],
        "level": "DEBUG" if DEBUG else "INFO",
    },
    "loggers": {
        "django_structlog": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "django.request": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "django.server": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}

structlog.configure(
    processors=[
        *_shared_processors,
        structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
)
