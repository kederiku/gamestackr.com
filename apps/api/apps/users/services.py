"""Services métier de l'app users (logique réutilisable hors des vues)."""

from django.contrib.auth.models import AbstractBaseUser

from .consent import CURRENT_LEGAL_VERSIONS, DOCUMENT_PRIVACY, DOCUMENT_TERMS
from .models import TermsAcceptance


def record_initial_consent(user: AbstractBaseUser, ip: str | None = None) -> None:
    """Enregistre l'acceptation des CGU + politique de confidentialité courantes.

    Idempotent (get_or_create sur la contrainte unique user+document+version) :
    rejouable sans créer de doublon. Utilisé à l'inscription (consentement actif)
    et réutilisable au login pour rattraper une nouvelle version.
    """
    for document_type in (DOCUMENT_TERMS, DOCUMENT_PRIVACY):
        TermsAcceptance.objects.get_or_create(
            user=user,
            document_type=document_type,
            version=CURRENT_LEGAL_VERSIONS[document_type],
            defaults={"ip_address": ip},
        )
