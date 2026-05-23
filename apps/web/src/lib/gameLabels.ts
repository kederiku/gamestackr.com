import type { components } from "@gamestackr/api-types";

type CategoryEnum = components["schemas"]["CategoryEnum"];
type StatusEnum = components["schemas"]["Status359Enum"];

/**
 * Libellés FR pour les enums `Game.category` — `MAIN_GAME` est omis volontairement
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
