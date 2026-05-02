import type { components } from "@gamestackr/api-types";
import { PixelRatio } from "react-native";

type Asset = components["schemas"]["Asset"];

/**
 * Choisit la variante WebP la plus adaptée à la dimension cible affichée.
 *
 * Multiplie `targetWidth` par le `PixelRatio` du device pour cibler la bonne
 * résolution (retina @2x/@3x). Prend la plus petite variante ≥ besoin réel.
 * Si aucune variante n'est ≥ (ou aucune variante n'existe), on retombe sur
 * l'original — légitime pour les images petites où aucune variante n'a été
 * générée (no-upscale côté backend).
 */
export function pickAssetSource(
  asset: Pick<Asset, "image" | "variants">,
  targetWidth: number,
  density: number = PixelRatio.get(),
): string {
  const variants = asset.variants ?? {};
  const targetPx = targetWidth * density;

  const widths = Object.keys(variants)
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  if (widths.length === 0) return asset.image;

  const fit = widths.find((w) => w >= targetPx) ?? widths[widths.length - 1];
  return variants[String(fit)] ?? asset.image;
}
