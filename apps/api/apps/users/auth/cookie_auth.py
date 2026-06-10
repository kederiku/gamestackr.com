"""Authentification JWT par cookie httpOnly pour le client web.

Cohabite avec l'authentification Bearer header utilisée par le mobile :
- Si le cookie est présent, on l'utilise.
- Sinon, on délègue à la classe JWTAuthentication standard (Bearer header).
"""

from rest_framework.response import Response
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

ACCESS_COOKIE_NAME = "access_token"
REFRESH_COOKIE_NAME = "refresh_token"


def clear_auth_cookies(response: Response) -> None:
    """Efface les deux cookies JWT httpOnly (access + refresh).

    Symétrique de `_cookie_kwargs` côté pose (WebLoginView/WebRefreshView) :
    même `path="/"`, sinon le navigateur conserverait les cookies. Utilisé par
    le logout web et la suppression de compte. Sans effet côté mobile (Bearer).
    """
    response.delete_cookie(ACCESS_COOKIE_NAME, path="/")
    response.delete_cookie(REFRESH_COOKIE_NAME, path="/")


class JWTCookieAuthentication(JWTAuthentication):
    """Lit le JWT depuis un cookie httpOnly avant de tenter le header Authorization."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(ACCESS_COOKIE_NAME)
        if raw_token is None:
            return super().authenticate(request)

        try:
            validated_token = self.get_validated_token(raw_token)
        except (InvalidToken, TokenError):
            # Le cookie access est expiré/invalide. Il est envoyé PASSIVEMENT par
            # le navigateur (httpOnly → le front ne peut pas l'effacer lui-même),
            # donc le traiter comme une erreur dure ferait remonter un 401 AVANT
            # l'évaluation des permissions — y compris sur les endpoints publics
            # (AllowAny), cassant l'affichage du catalogue pour un visiteur dont
            # la session a expiré. On retombe sur le comportement standard : un
            # Bearer header valide est toujours honoré, sinon la requête est
            # anonyme (AllowAny passe, les endpoints protégés renvoient 401 via la
            # permission, et le client déclenche /v1/auth/web/refresh/).
            return super().authenticate(request)

        return self.get_user(validated_token), validated_token
