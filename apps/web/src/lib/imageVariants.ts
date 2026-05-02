import type { components } from "@gamestackr/api-types";

type Asset = components["schemas"]["Asset"];

/**
 * Construit l'attribut srcset pour un format donné à partir de `asset.variants`.
 * Format : "<url> <width>w, <url> <width>w, ..."
 *
 * Retourne `undefined` si le format n'a pas de variantes (image trop petite
 * pour bénéficier du redimensionnement, ou asset legacy non rétro-converti).
 */
export function buildVariantSrcset(
  asset: Pick<Asset, "variants">,
  format: string,
): string | undefined {
  const widths = asset.variants?.[format];
  if (!widths || Object.keys(widths).length === 0) return undefined;
  return Object.entries(widths)
    .map(([w, url]) => `${url} ${w}w`)
    .sort()
    .join(", ");
}

export type AspectRatio = "portrait" | "landscape" | "square";

/**
 * `sizes` par défaut selon le contexte d'affichage. Cohérent avec les
 * dimensions visées dans l'app (cartes de jeu, hero, icônes).
 */
export const DEFAULT_SIZES: Record<AspectRatio, string> = {
  portrait: "(min-width: 1024px) 240px, (min-width: 640px) 200px, 50vw",
  landscape: "(min-width: 1024px) 50vw, 100vw",
  square: "96px",
};
