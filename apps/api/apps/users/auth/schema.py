"""Authentification web et mobile dans le contrat OpenAPI."""

from typing import ClassVar

from drf_spectacular.contrib.rest_framework_simplejwt import SimpleJWTScheme

from .cookie_auth import ACCESS_COOKIE_NAME, JWTCookieAuthentication


class JWTCookieScheme(SimpleJWTScheme):
    target_class = JWTCookieAuthentication
    name: ClassVar[list[str]] = ["cookieAuth", "jwtAuth"]

    def get_security_requirement(self, auto_schema):
        # Chaque entrée est une alternative. Un seul objet exigerait les deux.
        return [{name: []} for name in self.name]

    def get_security_definition(self, auto_schema):
        return [
            {"type": "apiKey", "in": "cookie", "name": ACCESS_COOKIE_NAME},
            super().get_security_definition(auto_schema),
        ]
