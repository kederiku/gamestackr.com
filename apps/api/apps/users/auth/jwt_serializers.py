"""Serializer SimpleJWT custom : interception 2FA pour le login Bearer (mobile).

`TokenObtainPairSerializer.validate()` valide username/password et peuple
`self.user` AVANT de générer les tokens. On surcharge pour intercepter le cas
2FA : si l'utilisateur a un device confirmé, on NE retourne JAMAIS de tokens —
seulement `{two_factor_required, pending_token}`. Aucun access/refresh ne peut
donc fuiter dans la réponse d'un compte protégé par 2FA.
"""

from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .pending import issue_pending_token
from .totp_service import confirmed_device_for


class TwoFactorTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs: dict) -> dict:
        # super().validate() authentifie et peuple self.user, puis construit la
        # paire de tokens. On le laisse authentifier (mauvais mdp → 401 normal)
        # mais on remplace son résultat pour un user 2FA.
        data = super().validate(attrs)
        if confirmed_device_for(self.user) is not None:
            return {"two_factor_required": True, "pending_token": issue_pending_token(self.user)}
        return data
