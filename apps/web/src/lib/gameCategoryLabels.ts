import type { components } from "@gamestackr/api-types";

type CategoryEnum = components["schemas"]["CategoryEnum"];

/**
 * Mapping FR de `Game.category` (enum backend).
 *
 * WHY : tagging contextuel pour distinguer DLC / extensions / remakes / etc.
 *   dans les listings (résultats GlobalSearch, sections "DLC & extensions",
 *   etc.). `MAIN_GAME` mappe à "Jeu" pour les contextes où on mixe toutes
 *   les catégories (ex: GlobalSearch — sinon l'utilisateur ne sait pas que
 *   c'est un jeu principal vs un DLC).
 * EDGE : nouvelle catégorie ajoutée à l'enum (ex: "STANDALONE_EXPANSION") →
 *   le helper `gameCategoryLabel` fallback sur la valeur brute, pas de crash.
 */
export const CATEGORY_LABELS_FR: Record<CategoryEnum, string> = {
  MAIN_GAME: "Jeu",
  DLC: "DLC",
  EXPANSION: "Extension",
  REMAKE: "Remake",
  COLLECTION: "Collection",
};

/**
 * Helper safe pour `CATEGORY_LABELS_FR` — fallback gracieux sur valeur brute.
 *
 * USAGE : `gameCategoryLabel(game.category)` → "Jeu" / "DLC" / "" si null.
 */
export function gameCategoryLabel(category?: CategoryEnum | null): string {
  if (!category) return "";
  return CATEGORY_LABELS_FR[category] ?? category;
}
