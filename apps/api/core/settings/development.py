"""Settings de développement local."""

from .base import *
from .base import EMAIL_HOST, INSTALLED_APPS, MIDDLEWARE, REST_FRAMEWORK

DEBUG = True

ALLOWED_HOSTS = ["*"]

INTERNAL_IPS = ["127.0.0.1", "localhost"]

# E-mails en dev :
#   - EMAIL_HOST renseigné dans apps/api/.env → on NE touche à rien : le backend
#     résolu par base.py est conservé (SMTP par défaut, ou l'EMAIL_BACKEND
#     explicite de l'env) → on peut tester un envoi réel en local.
#   - EMAIL_HOST vide (cas par défaut) → backend console : aucun SMTP requis, le
#     code de vérification s'affiche dans `make api-logs`. Note : dans ce cas la
#     console l'emporte même sur un EMAIL_BACKEND posé dans .env (volontaire :
#     sans hôte SMTP, le backend SMTP ne pourrait rien envoyer).
# Sans ce garde, les var SMTP du .env étaient ignorées et aucun mail ne partait.
if not EMAIL_HOST:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# Throttle relâché en dev : Vite HMR + React 19 StrictMode (useEffect 2×) +
# polling progress du player + queries TanStack font sauter le 200/min user
# en quelques refreshs. On garde les classes activées (pour ne pas masquer
# des bugs de boucle infinie) mais on relève les limites à un niveau qu'on
# ne touche qu'en cas de vrai problème.
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_THROTTLE_RATES": {
        **REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
        "anon": "10000/min",
        "user": "10000/min",
        "search": "2000/min",
    },
}

# django-silk : profiler SQL/HTTP en dev pour catch les N+1 sans deviner.
# Disponible sur /silk/ une fois activé. Off si la dépendance n'est pas
# installée (CI / installs minimales) — `silk` est dans dependency-groups.dev
# de pyproject.toml.
try:
    import silk

    INSTALLED_APPS = (*INSTALLED_APPS, "silk")
    MIDDLEWARE = ("silk.middleware.SilkyMiddleware", *MIDDLEWARE)
    SILKY_PYTHON_PROFILER = False  # cProfile : activer uniquement quand on profile
    SILKY_AUTHENTICATION = False  # local only — pas exposé en prod
    SILKY_AUTHORISATION = False
    SILKY_META = True  # enregistre les requêtes silk elle-même (utile pour debug)
    SILKY_INTERCEPT_PERCENT = 100  # capture 100% en dev
except ImportError:
    pass
