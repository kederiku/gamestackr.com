"""Types de documents soumis à acceptation (RGPD art. 7).

Les **versions** courantes ne vivent plus ici : elles sont éditables en admin
sur `legal.LegalDocument.version` et lues via
`users.services.get_current_consent_versions()`. Ce module ne garde que les
identifiants de type de document (utilisés par le modèle TermsAcceptance et le
mapping de consentement).
"""

DOCUMENT_TERMS = "terms"
DOCUMENT_PRIVACY = "privacy"
