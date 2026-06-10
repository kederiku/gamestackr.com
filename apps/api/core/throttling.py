"""Throttles DRF avec exemption d'un *renderer* first-party de confiance.

WHY : la web app est rendue côté serveur À LA REQUÊTE (SSR) ; ce serveur fetche
cette API pour produire chaque page. Un crawler parcourant tout le catalogue
génère beaucoup d'appels via le serveur SSR (une seule IP). Ce serveur est
first-party (de confiance) et joint le header ``X-Render-Token``. Quand il matche
``settings.RENDER_BYPASS_TOKEN`` (secret partagé serveur SSR ↔ API), on exempte
la requête des throttles anon/user/scoped — SANS rien changer pour le public
(token absent/incorrect → throttle normal).

Sécurité : le secret n'est jamais exposé côté navigateur (le client web ne
l'envoie pas — cf. garde ``import.meta.env.SSR`` côté web). S'il n'est pas
configuré (``RENDER_BYPASS_TOKEN`` vide), l'exemption est inactive (défaut sûr).

L'exemption est en outre limitée aux **méthodes sûres** (GET/HEAD/OPTIONS) : le
serveur SSR ne fait que lire le catalogue. Ainsi, même si le token venait à
fuiter, il ne permettrait PAS de contourner les throttles des endpoints
sensibles en écriture (``register``, ``auth`` login/refresh, ``account_deletion``,
``data_export``…) qui passent tous par POST/DELETE.
"""

from django.conf import settings
from rest_framework.permissions import SAFE_METHODS
from rest_framework.throttling import (
    AnonRateThrottle,
    ScopedRateThrottle,
    UserRateThrottle,
)


def _is_trusted_renderer(request) -> bool:
    token = getattr(settings, "RENDER_BYPASS_TOKEN", "")
    if not token or request.method not in SAFE_METHODS:
        return False
    return request.headers.get("X-Render-Token") == token


class RenderExemptMixin:
    """Court-circuite `allow_request` pour le renderer SSR de confiance.

    À composer AVANT la classe de throttle DRF (`class X(RenderExemptMixin,
    SomeRateThrottle)`) : requête first-party → exemptée, sinon délégation au
    throttle standard via `super()`."""

    def allow_request(self, request, view):
        if _is_trusted_renderer(request):
            return True
        return super().allow_request(request, view)


class ExemptAnonRateThrottle(RenderExemptMixin, AnonRateThrottle):
    pass


class ExemptUserRateThrottle(RenderExemptMixin, UserRateThrottle):
    pass


class ExemptScopedRateThrottle(RenderExemptMixin, ScopedRateThrottle):
    pass
