import type { components } from "@gamestackr/api-types";

type Asset = components["schemas"]["Asset"];

/**
 * Construit l'attribut `srcset` pour un format donné à partir d'`asset.variants`.
 *
 * WHY : le backend pré-génère des variantes responsive par format
 *   (`{avif: {360: url, 720: url, 1080: url}, webp: {...}}`) lors de l'upload.
 *   Le navigateur choisit la variante optimale selon DPI + viewport via
 *   `sizes`. Retourne `undefined` si pas de variantes (asset legacy ou trop
 *   petit pour bénéficier du redimensionnement).
 * FORMAT SORTIE : `"<url> <width>w, <url> <width>w, ..."`.
 */
export function buildVariantSrcset(
  asset: Pick<Asset, "variants">,
  format: string,
): string | undefined {
  const widths = asset.variants?.[format];
  if (!widths || Object.keys(widths).length === 0) return undefined;
  // Tri numérique croissant par largeur : un `.sort()` lexicographique placerait
  // "1080w" avant "360w" (ordre des chaînes), ce qui n'est pas valide.
  return Object.entries(widths)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([w, url]) => `${url} ${w}w`)
    .join(", ");
}

/** Un seul ordre de préférence pour <picture> et les préchargements du panorama. */
export function variantSources(asset: Pick<Asset, "variants">) {
  const sources: { type: string; srcSet: string }[] = [];
  for (const format of ["avif", "webp"]) {
    const srcSet = buildVariantSrcset(asset, format);
    if (srcSet) sources.push({ type: `image/${format}`, srcSet });
  }
  return sources;
}

export type AspectRatio = "portrait" | "landscape" | "square";

/**
 * Attribut `sizes` par défaut selon l'aspect ratio — calé sur les layouts réels.
 *
 * WHY : `sizes` indique au navigateur la largeur réelle à laquelle l'image
 *   sera rendue (vs la taille naturelle de l'asset). Sans `sizes` correct,
 *   le navigateur télécharge une variante trop grande → bande passante
 *   gâchée. Valeurs alignées sur les grilles browse (`grid-cols-2` mobile →
 *   `lg:grid-cols-5` desktop).
 */
export const DEFAULT_SIZES: Record<AspectRatio, string> = {
  portrait: "(min-width: 1024px) 240px, (min-width: 640px) 200px, 50vw",
  landscape: "(min-width: 1680px) 1616px, 100vw",
  square: "96px",
};

/** Les images différées peuvent utiliser leur largeur réelle une fois le CSS
 * appliqué. La valeur de repli sert aussi au préchargement des panoramas. */
export function imageSizes(aspectRatio: AspectRatio, priority = false, sizes?: string) {
  const fallback = sizes?.replace(/^auto(?:,\s*|$)/, "") || DEFAULT_SIZES[aspectRatio];
  return priority ? fallback : `auto, ${fallback}`;
}
