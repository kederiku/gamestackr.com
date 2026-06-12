import type { components } from "@gamestackr/api-types";

/** Enum des kinds de liens externes d'un jeu (aligné sur `Kind.choices` Django). */
export type ExternalLinkKind = components["schemas"]["GameExternalLinkKindEnum"];

/**
 * Libellés courts FR par kind de lien externe — mapping UNIQUE web + mobile
 * (même précédent que `KIND_LABELS` pour les noms alternatifs).
 *
 * WHY : le mapping doit rester exhaustif sur tous les kinds de l'enum
 *   backend ; si l'API en ajoute un nouveau, TypeScript râle ici
 *   (Record<Enum, ...>) avant l'UI. Les icônes restent par plateforme
 *   (lucide-react côté web, lucide-react-native côté mobile) et ne sont
 *   donc PAS mutualisées ici.
 */
export const EXTERNAL_LINK_LABELS: Record<ExternalLinkKind, string> = {
  STEAM: "Steam",
  EPIC: "Epic Games",
  GOG: "GOG",
  NINTENDO: "Nintendo eShop",
  PLAYSTATION: "PlayStation Store",
  XBOX: "Xbox / Microsoft Store",
  WIKIPEDIA: "Wikipédia",
  IGDB: "IGDB",
  OFFICIAL: "Site officiel",
  OTHER: "Lien externe",
};
