"""Authentification JWT par cookie httpOnly pour le client web.

Cohabite avec l'authentification Bearer header utilisée par le mobile :
- Si le cookie est présent, on l'utilise.
- Sinon, on délègue à la classe JWTAuthentication standard (Bearer header).
"""

from rest_framework_simplejwt.authentication import JWTAuthentication

ACCESS_COOKIE_NAME = "access_token"
REFRESH_COOKIE_NAME = "refresh_token"


class JWTCookieAuthentication(JWTAuthentication):
    """Lit le JWT depuis un cookie httpOnly avant de tenter le header Authorization."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(ACCESS_COOKIE_NAME)
        if raw_token is None:
            return super().authenticate(request)

        validated_token = self.get_validated_token(raw_token)
        return self.get_user(validated_token), validated_token
