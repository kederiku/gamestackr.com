import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Classes Tailwind de la grille catalogue responsive — source unique.
 *
 * WHY : la même chaîne (2 → 7 colonnes selon le breakpoint) était dupliquée
 *   à l'identique sur le Browse (grille + skeleton), les hubs taxonomies et
 *   franchises. Centraliser évite la dérive visuelle entre ces écrans qui
 *   doivent rester strictement alignés.
 * USAGE direct (skeleton ou markup custom) : `className={GAME_GRID_CLASSES}`.
 */
export const GAME_GRID_CLASSES =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7";

interface GameGridProps {
  children: ReactNode;
  /** Classes supplémentaires mergées via `cn()` (mt-*, etc.). */
  className?: string;
}

/**
 * Wrapper de layout pour les grilles de jeux du catalogue.
 *
 * WHY : applique `GAME_GRID_CLASSES` à un `<div>` et rend ses enfants. Les
 *   call sites mappent eux-mêmes leur liste (cards `GameCardGrid` ou
 *   skeletons) — ce composant ne s'occupe QUE du layout responsive, pas du
 *   contenu, ce qui le garde réutilisable sans sur-abstraction.
 */
export function GameGrid({ children, className }: GameGridProps) {
  return <div className={cn(GAME_GRID_CLASSES, className)}>{children}</div>;
}
