"""E-mails transactionnels des flows de sécurité (codes à 6 chiffres).

Remplace l'e-mail de vérification par LIEN (cf. email_verification.py, conservé
uniquement pour la dépréciation du endpoint token). Même philosophie que
l'existant : template texte simple + fallback inline (on n'échoue jamais le
flow appelant pour un template manquant). Le code n'est JAMAIS loggué.
"""

from django.conf import settings
from django.core.mail import send_mail
from django.template.loader import render_to_string


def _send(user, subject: str, template: str, fallback: str, code: str) -> None:
    context = {
        "username": user.username,
        "code": code,
        "ttl_minutes": settings.EMAIL_CODE_TTL_SECONDS // 60,
    }
    try:
        body = render_to_string(template, context)
    except Exception:
        body = fallback.format(**context)
    send_mail(
        subject=subject,
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )


def send_verification_code_email(user, code: str) -> None:
    if not user.email:
        return
    _send(
        user,
        subject="Ton code de vérification — Gamestackr",
        template="users/email_verification_code.txt",
        fallback=(
            "Bonjour {username},\n\n"
            "Ton code de vérification Gamestackr : {code}\n\n"
            "Saisis-le dans l'application pour activer ton compte. "
            "Il expire dans {ttl_minutes} minutes.\n\n"
            "Si tu n'es pas à l'origine de cette inscription, ignore cet e-mail.\n"
        ),
        code=code,
    )


def send_account_exists_email(user) -> None:
    """Notifie le titulaire qu'une inscription a été tentée sur son adresse.

    Envoyé quand quelqu'un tente de s'inscrire avec un e-mail déjà rattaché à un
    compte ACTIF. Double objectif : (1) sécurité — prévenir le vrai propriétaire
    d'une tentative sur son adresse ; (2) anti-énumération — cette branche fait
    AUSSI un envoi SMTP, ce qui aligne sa latence sur celle du cas nominal (sans
    quoi l'absence d'envoi distinguerait un compte existant par le timing).
    Ne contient aucun secret (ni code, ni lien d'activation).
    """
    if not user.email:
        return
    context = {"username": user.username, "frontend_url": settings.FRONTEND_URL}
    fallback = (
        "Bonjour {username},\n\n"
        "Quelqu'un vient de tenter de créer un compte Gamestackr avec ton "
        "adresse e-mail, mais un compte existe déjà.\n\n"
        "Si c'était toi, connecte-toi simplement ({frontend_url}). Si tu as "
        "oublié ton mot de passe, utilise « mot de passe oublié ». Sinon, "
        "ignore cet e-mail — aucun nouveau compte n'a été créé.\n"
    )
    try:
        body = render_to_string("users/account_exists.txt", context)
    except Exception:
        body = fallback.format(**context)
    send_mail(
        subject="Tentative d'inscription avec ton adresse — Gamestackr",
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )


def send_password_reset_email(user, code: str) -> None:
    if not user.email:
        return
    _send(
        user,
        subject="Réinitialisation de ton mot de passe — Gamestackr",
        template="users/password_reset_code.txt",
        fallback=(
            "Bonjour {username},\n\n"
            "Ton code de réinitialisation Gamestackr : {code}\n\n"
            "Saisis-le avec ton nouveau mot de passe. "
            "Il expire dans {ttl_minutes} minutes.\n\n"
            "Si tu n'as pas demandé cette réinitialisation, ignore cet e-mail — "
            "ton mot de passe reste inchangé.\n"
        ),
        code=code,
    )
