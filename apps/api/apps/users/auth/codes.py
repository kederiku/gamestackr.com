"""Service des codes à 6 chiffres envoyés par e-mail (vérification, reset mdp).

Garanties (OWASP ASVS) :
- génération CSPRNG (`secrets`), jamais stocké en clair (sha256) ;
- TTL court (`EMAIL_CODE_TTL_SECONDS`), usage unique (`used_at`) ;
- essais plafonnés (`EMAIL_CODE_MAX_ATTEMPTS`) avec incrément ATOMIQUE
  (`F("attempts") + 1`) — pas de race qui laisserait dépasser le plafond ;
- comparaison constant-time (`hmac.compare_digest` sur les hex) ;
- l'émission d'un nouveau code invalide les précédents du même (user, purpose) ;
- `verify_code` a un comportement strictement identique (False, sans détail)
  pour : code inconnu, code faux, code expiré, code épuisé, code déjà utilisé —
  aucun oracle. La distinction d'erreur exposée aux clients est portée par la
  vue de façon volontairement grossière (cf. views).
"""

import hashlib
import hmac
import secrets
from datetime import timedelta

from django.conf import settings
from django.db.models import F
from django.utils import timezone
from users.models import EmailCode

CODE_LENGTH = 6


def _hash(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def issue_code(user, purpose: str) -> str:
    """Émet un nouveau code pour (user, purpose) et invalide les précédents.

    Retourne le code EN CLAIR (à envoyer par e-mail, jamais à logguer).
    """
    now = timezone.now()
    EmailCode.objects.filter(user=user, purpose=purpose, used_at__isnull=True).update(used_at=now)
    code = f"{secrets.randbelow(10**CODE_LENGTH):0{CODE_LENGTH}d}"
    EmailCode.objects.create(
        user=user,
        purpose=purpose,
        code_hash=_hash(code),
        expires_at=now + timedelta(seconds=settings.EMAIL_CODE_TTL_SECONDS),
    )
    return code


def verify_code(user, purpose: str, submitted: str) -> bool:
    """Vérifie et CONSOMME le code actif de (user, purpose).

    Single-use : un succès marque le code `used_at`. Chaque échec incrémente
    `attempts` atomiquement ; au-delà du plafond le code est définitivement
    refusé (l'utilisateur doit en redemander un).
    """
    now = timezone.now()
    record = (
        EmailCode.objects.filter(
            user=user,
            purpose=purpose,
            used_at__isnull=True,
            expires_at__gt=now,
        )
        .order_by("-created_at")
        .first()
    )
    if record is None:
        return False

    # Incrément AVANT comparaison : un attaquant qui spam ne gagne pas un
    # essai gratuit par requête concurrente (le plafond se lit après update).
    EmailCode.objects.filter(pk=record.pk).update(attempts=F("attempts") + 1)
    record.refresh_from_db(fields=["attempts", "used_at"])
    if record.used_at is not None or record.attempts > settings.EMAIL_CODE_MAX_ATTEMPTS:
        return False

    if not hmac.compare_digest(record.code_hash, _hash(submitted or "")):
        return False

    # Consommation : claim atomique — un seul gagnant si deux requêtes
    # valident le même code simultanément.
    claimed = EmailCode.objects.filter(pk=record.pk, used_at__isnull=True).update(used_at=now)
    return claimed == 1
