"""Versions courantes des documents légaux soumis à acceptation.

Ces valeurs DOIVENT rester synchronisées avec `LEGAL_VERSIONS` côté front
(`packages/constants/src/index.ts`). À chaque mise à jour substantielle d'un
document (CGU, politique de confidentialité), on incrémente la version ici et
côté front pour redemander l'acceptation aux utilisateurs.

Le format de version est une date ISO (`YYYY-MM-DD`) : lisible, monotone, et
suffisant pour tracer la preuve d'acceptation (RGPD art. 7).
"""

DOCUMENT_TERMS = "terms"
DOCUMENT_PRIVACY = "privacy"

CURRENT_LEGAL_VERSIONS: dict[str, str] = {
    DOCUMENT_TERMS: "2026-06-02",
    DOCUMENT_PRIVACY: "2026-06-02",
}
