"""Token signé de vérification d'e-mail — DÉPRÉCIÉ (remplacé par les codes).

La vérification de compte passe désormais par un code à 6 chiffres
(`users/auth/codes.py` + `emails.py`). Ce module ne subsiste QUE pour honorer
les anciens liens `?token=` encore en circulation, via le endpoint déprécié
`POST /v1/auth/verify-email/` (cf. `VerifyEmailView`). À supprimer une fois
`EMAIL_VERIFICATION_MAX_AGE` (3 j) écoulé après le déploiement.

Token SANS état : `django.core.signing` signe l'`id` de l'utilisateur avec une
durée de validité — auto-expirant, vérification idempotente.
"""

from django.conf import settings
from django.core import signing

_SALT = "users.email-verification"


def generate_email_verification_token(user) -> str:
    """Token signé encodant l'id utilisateur (auto-expirant)."""
    return signing.dumps({"uid": user.pk}, salt=_SALT)


def read_email_verification_token(token: str) -> int:
    """Retourne l'`uid` si le token est valide et non expiré.

    Lève `signing.BadSignature` (ou `signing.SignatureExpired`) sinon — à
    rattraper côté vue pour renvoyer une 400.
    """
    data = signing.loads(token, salt=_SALT, max_age=settings.EMAIL_VERIFICATION_MAX_AGE)
    return int(data["uid"])
