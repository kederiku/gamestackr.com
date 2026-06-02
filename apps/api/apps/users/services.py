"""Services métier de l'app users (logique réutilisable hors des vues)."""

from django.contrib.auth.models import AbstractBaseUser

from .consent import DOCUMENT_PRIVACY, DOCUMENT_TERMS
from .models import TermsAcceptance


def get_current_consent_versions() -> dict[str, str]:
    """Versions courantes des documents soumis à consentement, lues en base.

    La version vit désormais sur `LegalDocument` (éditable en admin) : on lit
    `{consent_type: version}` pour les docs `terms`/`privacy`. Import paresseux
    de l'app `legal` pour éviter un cycle au chargement des modules.
    """
    from legal.models import LegalDocument

    return dict(
        LegalDocument.objects.exclude(consent_type="").values_list("consent_type", "version")
    )


def record_initial_consent(user: AbstractBaseUser, ip: str | None = None) -> None:
    """Enregistre l'acceptation des CGU + politique de confidentialité courantes.

    Idempotent (get_or_create sur la contrainte unique user+document+version) :
    rejouable sans créer de doublon. Utilisé à l'inscription (consentement actif)
    et réutilisable au login pour rattraper une nouvelle version. La version
    provient de la base (`LegalDocument.version`).
    """
    versions = get_current_consent_versions()
    for document_type in (DOCUMENT_TERMS, DOCUMENT_PRIVACY):
        version = versions.get(document_type)
        if not version:
            # Document de consentement absent/non versionné — rien à enregistrer.
            continue
        TermsAcceptance.objects.get_or_create(
            user=user,
            document_type=document_type,
            version=version,
            defaults={"ip_address": ip},
        )
