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

CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

# Garde-fou fail-fast : refuse de démarrer si un réglage critique est dangereux.
# `ALLOWED_HOSTS` / `SECRET_KEY` viennent de `from .base import *`.
validate_production_settings(
    allowed_hosts=ALLOWED_HOSTS,
    debug=DEBUG,
    secret_key=SECRET_KEY,
)
