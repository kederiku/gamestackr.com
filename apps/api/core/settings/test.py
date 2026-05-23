"""Settings dédiés aux tests pytest.

DATABASES est hérité de `base.py` (DATABASE_URL) — on s'aligne sur le moteur
réel (MariaDB) pour ne pas masquer des bugs spécifiques au moteur prod.
- Local : `make api-test` exécute pytest dans le conteneur web → mariadb du compose.
- CI : un service mariadb:11 est démarré dans le job (cf. .github/workflows/ci.yml).
"""

from .base import *
from .base import REST_FRAMEWORK

DEBUG = False

# MD5 (au lieu de PBKDF2) accélère significativement la création d'utilisateurs en tests.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

# Override CACHES → LocMemCache : pas de Redis externe à fournir au runner CI,
# tests parfaitement isolés (chaque run repart d'un cache vide).
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "tests-cache",
    }
}

# Throttling désactivé par défaut en tests (sinon flaky sur les suites qui font
# beaucoup d'appels). Les tests qui *valident* le throttling le réactivent
# explicitement via `@override_settings`.
REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    "DEFAULT_THROTTLE_CLASSES": (),
    "DEFAULT_THROTTLE_RATES": {},
}
