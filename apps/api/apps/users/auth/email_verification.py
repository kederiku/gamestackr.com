"""Vérification d'adresse e-mail à l'inscription (double opt-in).

Token SANS état : `django.core.signing` signe l'`id` de l'utilisateur avec une
durée de validité (`EMAIL_VERIFICATION_MAX_AGE`). Pas de modèle ni de job de
nettoyage — le token est auto-expirant et la vérification est idempotente
(une fois `is_active=True`, re-cliquer ne change rien).
"""

from django.conf import settings
from django.core import signing
from django.core.mail import send_mail
from django.template.loader import render_to_string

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


def build_verification_url(token: str) -> str:
    return f"{settings.FRONTEND_URL.rstrip('/')}/verifier-email?token={token}"


def send_verification_email(user) -> None:
    """Envoie l'e-mail de vérification à l'utilisateur (no-op si pas d'e-mail)."""
    if not user.email:
        return
    token = generate_email_verification_token(user)
    url = build_verification_url(token)
    context = {"username": user.username, "verification_url": url}
    # Template texte simple (pas de dépendance HTML). Fallback inline si le
    # template n'est pas résolu (sécurité : on n'échoue jamais l'inscription).
    try:
        body = render_to_string("users/email_verification.txt", context)
    except Exception:
        body = (
            f"Bonjour {user.username},\n\n"
            "Confirme ton adresse e-mail pour activer ton compte Gamestackr :\n"
            f"{url}\n\n"
            "Ce lien expire dans 3 jours. Si tu n'es pas à l'origine de cette "
            "inscription, ignore cet e-mail.\n"
        )
    send_mail(
        subject="Confirme ton adresse e-mail — Gamestackr",
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )
