"""Settings de développement local."""

from .base import *
from .base import INSTALLED_APPS, MIDDLEWARE

DEBUG = True

ALLOWED_HOSTS = ["*"]

INTERNAL_IPS = ["127.0.0.1", "localhost"]

EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# django-silk : profiler SQL/HTTP en dev pour catch les N+1 sans deviner.
# Disponible sur /silk/ une fois activé. Off si la dépendance n'est pas
# installée (CI / installs minimales) — `silk` est dans dependency-groups.dev
# de pyproject.toml.
try:
    import silk  # noqa: F401

    INSTALLED_APPS = (*INSTALLED_APPS, "silk")
    MIDDLEWARE = ("silk.middleware.SilkyMiddleware", *MIDDLEWARE)
    SILKY_PYTHON_PROFILER = False  # cProfile : activer uniquement quand on profile
    SILKY_AUTHENTICATION = False  # local only — pas exposé en prod
    SILKY_AUTHORISATION = False
    SILKY_META = True  # enregistre les requêtes silk elle-même (utile pour debug)
    SILKY_INTERCEPT_PERCENT = 100  # capture 100% en dev
except ImportError:
    pass
