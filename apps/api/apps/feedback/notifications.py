"""Notification email à l'équipe lors d'un nouveau feedback.

Best-effort : un échec SMTP ne doit JAMAIS faire échouer la soumission
publique — l'objet est déjà en base et l'admin Django reste la source de
vérité pour le traitement. Destinataire via env `FEEDBACK_NOTIFICATION_EMAIL`
(vide par défaut = notifications désactivées).
"""

import structlog
from django.conf import settings
from django.core.mail import send_mail
from django.urls import reverse

from .models import ContactMessage, Report

logger = structlog.get_logger(__name__)


def _admin_url(path: str) -> str:
    # Lien cliquable si API_PUBLIC_URL est configurée (prod) ; sinon le chemin
    # relatif reste utile comme repère. reverse() en amont respecte ADMIN_URL.
    base = settings.API_PUBLIC_URL.rstrip("/")
    return f"{base}{path}" if base else path


def _send(subject: str, body: str) -> None:
    recipient = settings.FEEDBACK_NOTIFICATION_EMAIL
    if not recipient:
        return
    try:
        send_mail(
            subject=subject,
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient],
            fail_silently=False,
        )
    except Exception:
        logger.warning("feedback_notification_failed", subject=subject)


def notify_new_contact_message(instance: ContactMessage) -> None:
    admin_path = _admin_url(reverse("admin:feedback_contactmessage_change", args=[instance.pk]))
    account = instance.user.username if instance.user else "anonyme"
    body = (
        f"De : {instance.name} <{instance.email}>\n"
        f"Compte : {account}\n"
        f"Sujet : {instance.subject or '(sans sujet)'}\n\n"
        f"{instance.message}\n\n"
        f"Traiter : {admin_path}\n"
    )
    _send(f"[Gamestackr] Nouveau message de contact #{instance.pk}", body)


def notify_new_report(instance: Report) -> None:
    admin_path = _admin_url(reverse("admin:feedback_report_change", args=[instance.pk]))
    account = instance.user.username if instance.user else "anonyme"
    body = (
        f"Cible : {instance.target}\n"
        f"Catégorie : {instance.get_category_display()}\n"
        f"Compte : {account}\n"
        f"Email : {instance.email or '(non renseigné)'}\n\n"
        f"{instance.message or '(pas de message)'}\n\n"
        f"Traiter : {admin_path}\n"
    )
    _send(f"[Gamestackr] Nouveau signalement #{instance.pk}", body)
