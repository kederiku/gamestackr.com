"""Settings dédiés aux tests pytest.

DATABASES est hérité de `base.py` (DATABASE_URL) — on s'aligne sur le moteur
réel (Postgres) pour ne pas masquer des bugs spécifiques au moteur prod.
- Local : `make api-test` exécute pytest dans le conteneur web → postgres du compose.
- CI : un service postgres:17-alpine est démarré dans le job (cf. .github/workflows/ci.yml).
"""

from .base import *

DEBUG = False

# MD5 (au lieu de PBKDF2) accélère significativement la création d'utilisateurs en tests.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
