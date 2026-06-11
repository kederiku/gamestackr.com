"""Serializer SimpleJWT custom : interception 2FA pour le login Bearer (mobile).

Le flux SimpleJWT sépare deux étapes :
- `TokenObtainSerializer.validate` (grand-parent) : authentifie username/password
  et peuple `self.user`, SANS générer de token (retourne `{}`) ;
- `TokenObtainPairSerializer.validate` : appelle le grand-parent puis génère la
  paire (ce qui crée un OutstandingToken).

On s'accroche APRÈS l'authentification mais AVANT la génération : si l'utilisateur
a la 2FA active, on retourne uniquement `{two_factor_required, pending_token}` —
aucun access/refresh n'est créé (donc aucun OutstandingToken jeté, et aucun token
ne peut fuiter dans la réponse d'un compte 2FA).
"""

from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenObtainSerializer,
)
from rest_framework_simplejwt.settings import api_settings

from .pending import issue_pending_token
from .totp_service import confirmed_device_for


class TwoFactorTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs: dict) -> dict:
        # Grand-parent : authentifie + peuple self.user, sans émettre de token.
        TokenObtainSerializer.validate(self, attrs)
        if confirmed_device_for(self.user) is not None:
            return {"two_factor_required": True, "pending_token": issue_pending_token(self.user)}
        # Pas de 2FA : on génère la paire (réplique de TokenObtainPairSerializer
        # sans re-authentifier).
        refresh = self.get_token(self.user)
        if api_settings.UPDATE_LAST_LOGIN:
            from django.contrib.auth.models import update_last_login

            update_last_login(None, self.user)
        return {"refresh": str(refresh), "access": str(refresh.access_token)}
