"""Validations fail-fast des settings de production.

Logique extraite ici (et non inline dans `production.py`) pour rester pure et
testable sans charger toute la configuration Django : la fonction prend ses
entrées en argument explicite et lève `ImproperlyConfigured` au moindre réglage
dangereux. `production.py` l'appelle au chargement du module → le process
refuse de démarrer si le déploiement est mal configuré, plutôt que d'exposer
silencieusement une faille (ALLOWED_HOSTS vide, DEBUG actif, SECRET_KEY faible).
"""

from __future__ import annotations

from collections.abc import Sequence

from django.core.exceptions import ImproperlyConfigured

# Valeur de bootstrap de SECRET_KEY (cf. apps/api/.env.example) qui ne doit
# jamais atterrir en production.
INSECURE_SECRET_KEY = "change-me-in-real-env"
MIN_SECRET_KEY_LENGTH = 50


def validate_production_settings(
    *,
    allowed_hosts: Sequence[str],
    debug: bool,
    secret_key: str,
    session_cookie_httponly: bool = True,
    csrf_cookie_httponly: bool = True,
) -> None:
    """Lève `ImproperlyConfigured` si un réglage critique est dangereux en prod.

    Args:
        allowed_hosts: liste `ALLOWED_HOSTS` résolue.
        debug: valeur de `DEBUG`.
        secret_key: valeur de `SECRET_KEY`.
        session_cookie_httponly: valeur de `SESSION_COOKIE_HTTPONLY`.
        csrf_cookie_httponly: valeur de `CSRF_COOKIE_HTTPONLY`.
    """
    errors: list[str] = []

    if debug:
        errors.append("DEBUG doit être False en production.")

    if not session_cookie_httponly:
        errors.append("SESSION_COOKIE_HTTPONLY doit être True en production.")

    if not csrf_cookie_httponly:
        errors.append("CSRF_COOKIE_HTTPONLY doit être True en production.")

    if not allowed_hosts:
        errors.append("ALLOWED_HOSTS (DJANGO_ALLOWED_HOSTS) ne doit pas être vide en production.")
    elif "*" in allowed_hosts:
        errors.append("ALLOWED_HOSTS ne doit pas contenir le wildcard '*' en production.")

    if not secret_key or secret_key == INSECURE_SECRET_KEY:
        errors.append(
            "SECRET_KEY (DJANGO_SECRET_KEY) doit être défini et différent de la valeur "
            "de bootstrap en production."
        )
    elif len(secret_key) < MIN_SECRET_KEY_LENGTH:
        errors.append(
            f"SECRET_KEY doit faire au moins {MIN_SECRET_KEY_LENGTH} caractères en production."
        )

    if errors:
        raise ImproperlyConfigured("Configuration de production invalide : " + " ".join(errors))
