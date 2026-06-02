"""Throttles d'authentification."""

from rest_framework.throttling import SimpleRateThrottle


class LoginUsernameRateThrottle(SimpleRateThrottle):
    """Limite les tentatives de login PAR username visé, toutes IP confondues.

    Complète (et ne remplace pas) le throttle `auth` par-IP appliqué à la vue :
      - le throttle par-IP borne le volume d'une même source (anti credential
        stuffing depuis une IP) ;
      - ce throttle par-username borne le brute-force *ciblé et distribué* d'un
        compte précis (plusieurs IP visant le même username), que le par-IP ne
        couvre pas.

    Clé de cache basée uniquement sur l'username tenté → indépendante de l'IP.
    """

    scope = "login_username"

    def get_cache_key(self, request, view) -> str | None:
        username = (request.data.get("username") or "").strip().lower()
        if not username:
            # Pas d'username (payload invalide) → laisser passer, le serializer
            # renverra un 400. Rien à scoper.
            return None
        return self.cache_format % {"scope": self.scope, "ident": username}
