import type { components } from "@gamestackr/api-types";

type CategoryEnum = components["schemas"]["CategoryEnum"];

/** Labels FR pour Game.category. Étend le mapping historiquement local
 *  à SectionDetails (DLC/Extension/Remake/Collection) avec `MAIN_GAME`
 *  → "Jeu" pour les contextes où les jeux principaux apparaissent
 *  taggés (ex: modal GlobalSearch qui mixe les catégories).
 *
 *  Si l'API ajoute une nouvelle catégorie à l'enum, elle tombera sur
 *  la valeur brute (ex: "STANDALONE_EXPANSION") via le fallback du
 *  helper ci-dessous — pas de crash. */
export const CATEGORY_LABELS_FR: Record<CategoryEnum, string> = {
  MAIN_GAME: "Jeu",
  DLC: "DLC",
  EXPANSION: "Extension",
  REMAKE: "Remake",
  COLLECTION: "Collection",
};

/** Helper avec fallback. Renvoie le label FR, sinon la valeur brute,
 *  sinon `""` si pas de category. */
export function gameCategoryLabel(category?: CategoryEnum | null): string {
  if (!category) return "";
  return CATEGORY_LABELS_FR[category] ?? category;
}
