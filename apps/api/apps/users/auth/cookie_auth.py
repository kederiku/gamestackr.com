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
    """Lit le JWT depuis un cookie httpOnly avant de tenter le header Authorization.

    Vérifie en plus la borne de révocation `sessions_invalidated_at`
    (users/auth/sessions.py) : un reset/changement de mot de passe doit
    révoquer IMMÉDIATEMENT les access déjà émis — la blacklist SimpleJWT ne
    couvre que les refresh. Tout access dont l'`iat` est strictement antérieur
    à la borne est rejeté (coût : 1 GET cache par requête authentifiée).
    """

    def get_user(self, validated_token):
        from users.auth.sessions import sessions_invalidated_ts

        user = super().get_user(validated_token)
        revoked_ts = sessions_invalidated_ts(user.pk)
        token_iat = validated_token.get("iat")
        if revoked_ts is not None and token_iat is not None and token_iat < int(revoked_ts):
            # Chemin Bearer : 401 franc (le mobile tente un refresh → refresh
            # blacklisté → logout). Chemin cookie : rattrapé dans authenticate()
            # → requête anonyme (même philosophie que le cookie expiré).
            raise InvalidToken("Session révoquée — reconnecte-toi.")
        return user

    def authenticate(self, request):
        raw_token = request.COOKIES.get(ACCESS_COOKIE_NAME)
        if raw_token is None:
            return super().authenticate(request)

        try:
            validated_token = self.get_validated_token(raw_token)
            # Le cookie access est expiré/invalide/révoqué. Il est envoyé
            # PASSIVEMENT par le navigateur (httpOnly → le front ne peut pas
            # l'effacer lui-même), donc le traiter comme une erreur dure ferait
            # remonter un 401 AVANT l'évaluation des permissions — y compris sur
            # les endpoints publics (AllowAny), cassant l'affichage du catalogue
            # pour un visiteur dont la session a expiré. On retombe sur le
            # comportement standard : un Bearer header valide est toujours
            # honoré, sinon la requête est anonyme (AllowAny passe, les endpoints
            # protégés renvoient 401 via la permission, et le client déclenche
            # /v1/auth/web/refresh/ — refresh blacklisté → logout côté client).
            return self.get_user(validated_token), validated_token
        except (InvalidToken, TokenError):
            return super().authenticate(request)
