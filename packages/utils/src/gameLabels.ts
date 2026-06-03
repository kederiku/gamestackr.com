import type { components } from "@gamestackr/api-types";

type CategoryEnum = components["schemas"]["CategoryEnum"];
type StatusEnum = components["schemas"]["Status359Enum"];

/**
 * Mapping FR exhaustif de `Game.category` (enum backend).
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

/**
 * Libellés FR pour les chips de carte — `MAIN_GAME` est omis volontairement
 * (c'est le cas par défaut, pas d'affichage requis sur les cards). Les cards
 * utilisent ce mapping pour afficher un chip discret distinguant DLC / Extension
 * / Remake / Collection des jeux principaux.
 */
export const CATEGORY_LABELS: Partial<Record<CategoryEnum, string>> = {
  DLC: "DLC",
  EXPANSION: "Extension",
  REMAKE: "Remake",
  COLLECTION: "Collection",
};

/**
 * Libellé de la relation au jeu parent, affiché au-dessus du titre dans le
 * hero de la fiche (ex: "Extension de Hades", "Remake de Resident Evil 2").
 *
 * WHY : centralise le mapping catégorie → préfixe pour rester exhaustif et
 *   cohérent web/mobile. Couvre TOUTES les catégories liées à un `parent_game`
 *   (DLC / EXPANSION / REMAKE). Les catégories sans parent direct
 *   (MAIN_GAME, COLLECTION — une compilation référence `included_games`, pas
 *   un parent) retournent `null` → le composant masque la ligne.
 * EDGE : `parentName` absent → `null` (pas de "Extension de " orphelin).
 */
const PARENT_RELATION_PREFIX: Partial<Record<CategoryEnum, string>> = {
  DLC: "DLC de",
  EXPANSION: "Extension de",
  REMAKE: "Remake de",
};

export function gameParentLabel(
  category: CategoryEnum | null | undefined,
  parentName: string | null | undefined,
): string | null {
  if (!category || !parentName) return null;
  const prefix = PARENT_RELATION_PREFIX[category];
  return prefix ? `${prefix} ${parentName}` : null;
}

/**
 * Libellés FR « eyebrow » pour le hero de la fiche jeu — variante éditoriale
 * de `CATEGORY_LABELS_FR` (ex: "Jeu vidéo" plutôt que "Jeu", "Compilation"
 * plutôt que "Collection") affichée au-dessus du titre quand aucune franchise
 * n'est mise en avant. Exhaustif pour couvrir toutes les catégories
 * (EXPANSION + COLLECTION inclus) côté web ET mobile.
 */
export const CATEGORY_EYEBROW_LABELS_FR: Record<CategoryEnum, string> = {
  MAIN_GAME: "Jeu vidéo",
  DLC: "DLC",
  EXPANSION: "Extension",
  REMAKE: "Remake",
  COLLECTION: "Compilation",
};

/**
 * Libellés FR pour `Game.status` — `RELEASED` est omis (état par défaut implicite).
 * Affiché uniquement sur le mode liste (GameCardList) en hover : information
 * contextuelle utile aux power-users sans saturer la densité au repos.
 */
export const STATUS_LABELS: Partial<Record<StatusEnum, string>> = {
  EARLY_ACCESS: "Early Access",
  BETA: "Bêta",
  ALPHA: "Alpha",
  CANCELLED: "Annulé",
  RUMORED: "Rumeur",
};

/**
 * Couleur du texte du badge status sur GameCardList. EARLY_ACCESS utilise
 * l'accent (signal positif de produit déjà jouable), CANCELLED le danger
 * (signal négatif), BETA/ALPHA/RUMORED restent en gris (info neutre).
 */
export const STATUS_TEXT_CLASS: Partial<Record<StatusEnum, string>> = {
  EARLY_ACCESS: "text-accent-to",
  BETA: "text-text-muted",
  ALPHA: "text-text-dim",
  CANCELLED: "text-danger",
  RUMORED: "text-text-dim",
};
