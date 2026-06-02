"""Utilitaires transverses de l'app users."""

from rest_framework.request import Request


def get_client_ip(request: Request) -> str | None:
    """Résout l'IP cliente, en tenant compte du proxy de prod (o2switch).

    En prod l'app tourne derrière Passenger ; l'IP réelle arrive dans
    `X-Forwarded-For` (premier élément de la liste). En local/dev on retombe
    sur `REMOTE_ADDR`. Renvoie `None` si aucune IP n'est résolvable (rien à
    stocker — l'IP est une preuve optionnelle du consentement).
    """
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip() or None
    return request.META.get("REMOTE_ADDR") or None
