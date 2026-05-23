import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge des classes Tailwind avec résolution des conflits.
 *
 * WHY : `clsx` gère les conditionnels (`{active: cond}`, arrays). `tailwind-
 *   merge` résout les conflits Tailwind (ex: `cn("p-2", "p-4")` → "p-4" car
 *   `p-4` écrase `p-2`). Sans `twMerge`, les deux classes coexisteraient et
 *   l'ordre dans la cascade CSS déciderait — fragile et non-prédictible.
 * USAGE : `cn("base", condition && "active", className)` — pattern omniprésent.
 * DEPS : `clsx`, `tailwind-merge` (deux libs minuscules combinées ici).
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
