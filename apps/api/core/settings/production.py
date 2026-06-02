"""Settings de production. À durcir avant tout déploiement réel."""

from .base import *
from .base import env
from .validators import validate_production_settings

DEBUG = False

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"

# Durcissement RGPD/sécurité des cookies. SESSION_COOKIE_HTTPONLY est True par
# défaut sous Django mais on le fige explicitement. CSRF_COOKIE_HTTPONLY peut
# passer à True sans casser la SPA : l'auth web utilise un JWT en cookie httpOnly
# (JWTCookieAuthentication), pas la CSRF/session Django — aucune vue DRF n'active
# SessionAuthentication, et l'admin émet son token CSRF dans le formulaire rendu
# côté serveur (pas besoin que le cookie soit lisible en JS).
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_HTTPONLY = True
# Limite la fuite d'URL (donc d'éventuels identifiants en query string) vers les
# tiers : on n'envoie le chemin complet qu'en navigation same-origin.
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"

CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

# Garde-fou fail-fast : refuse de démarrer si un réglage critique est dangereux.
# `ALLOWED_HOSTS` / `SECRET_KEY` viennent de `from .base import *`.
validate_production_settings(
    allowed_hosts=ALLOWED_HOSTS,
    debug=DEBUG,
    secret_key=SECRET_KEY,
    session_cookie_httponly=SESSION_COOKIE_HTTPONLY,
    csrf_cookie_httponly=CSRF_COOKIE_HTTPONLY,
)
