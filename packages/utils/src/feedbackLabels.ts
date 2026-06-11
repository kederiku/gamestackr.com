import type { components } from "@gamestackr/api-types";

export type ReportCategory = components["schemas"]["ReportCategoryEnum"];

/** Type de cible d'un signalement — pilote les catégories proposées et le
 * champ FK envoyé (`game` / `company` / `video`). */
export type ReportTargetKind = "game" | "company" | "video";

/**
 * Libellés FR des catégories de signalement — mapping UNIQUE web + mobile,
 * typé sur l'enum OpenAPI généré (exhaustif : une nouvelle catégorie côté
 * backend force la mise à jour ici à la compilation).
 */
export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  INCORRECT_INFO: "Information incorrecte",
  MISSING_INFO: "Information manquante",
  VIDEO_BROKEN: "La vidéo ne se lance pas",
  VIDEO_UNAVAILABLE: "Vidéo supprimée ou indisponible",
  OTHER: "Autre",
};

/**
 * Catégories proposées par type de cible — miroir de `CATEGORIES_BY_TARGET`
 * côté API (apps/feedback/models.py) : une catégorie hors de cette liste est
 * rejetée en 400. Les formulaires n'affichent QUE ces options.
 */
export const REPORT_CATEGORIES_BY_TARGET: Record<ReportTargetKind, readonly ReportCategory[]> = {
  game: ["INCORRECT_INFO", "MISSING_INFO", "OTHER"],
  company: ["INCORRECT_INFO", "MISSING_INFO", "OTHER"],
  video: ["VIDEO_BROKEN", "VIDEO_UNAVAILABLE", "OTHER"],
};

/** Titres des modales de signalement par cible (web + mobile). */
export const REPORT_TARGET_TITLES: Record<ReportTargetKind, string> = {
  game: "Signaler une erreur sur cette fiche",
  company: "Signaler une erreur sur cette fiche",
  video: "Signaler un problème avec cette vidéo",
};
