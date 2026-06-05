import type { components } from "@gamestackr/api-types";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { type AspectRatio, buildVariantSrcset, DEFAULT_SIZES } from "@/lib/imageVariants";
import { BlurhashBackground } from "./BlurhashBackground";
import { PlaceholderImage } from "./PlaceholderImage";

type Asset = components["schemas"]["Asset"];
type AssetType = components["schemas"]["AssetTypeEnum"];

interface GameImageProps {
  slug: string;
  name: string;
  assets?: Asset[];
  preferredType?: AssetType;
  /** Types testés successivement si `preferredType` est absent des assets.
   *  Permet ex. ICON → LIBRARY → placeholder pour les jeux non encore
   *  re-seedés avec des icônes. */
  fallbackTypes?: readonly AssetType[];
  /** Forme du placeholder si aucun asset n'est trouvé. "name" (default) =
   *  nom complet centré (cards). "initial" = 1ère lettre uniquement
   *  (icônes 40×40 où le nom complet déborderait). */
  placeholderVariant?: "name" | "initial";
  aspectRatio?: AspectRatio;
  /** Override l'attribut `sizes` (média queries → largeur rendue). */
  sizes?: string;
  className?: string;
  /** Image critique pour le LCP (typiquement le hero d'une fiche détail).
   *  Pose `fetchpriority="high"` + `loading="eager"` au lieu de la valeur
   *  lazy par défaut → le navigateur priorise le téléchargement. */
  priority?: boolean;
}

const ASPECT_CLASSES: Record<AspectRatio, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

/** Dimensions intrinsèques par ratio, posées en attributs `width`/`height` sur
 *  le `<img>`. La taille rendue reste pilotée par le CSS (`size-full` dans un
 *  wrapper `aspect-*`) : ces attributs ne servent qu'à donner au navigateur le
 *  ratio avant le chargement → renfort anti-CLS (en plus de l'aspect-ratio du
 *  wrapper). Valeurs cohérentes avec ASPECT_CLASSES (2:3 / 16:9 / 1:1). */
const ASPECT_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  portrait: { width: 400, height: 600 },
  landscape: { width: 640, height: 360 },
  square: { width: 400, height: 400 },
};

/**
 * Image de jeu responsive — `<picture>` AVIF/WebP + srcset + blurhash.
 *
 * WHY : composant central pour toute image de jeu (cover portrait/landscape/
 *   square, icônes). Gère seul : sélection d'asset par type avec fallback,
 *   placeholder si rien trouvé, blurhash de preview pendant le téléchargement,
 *   AVIF/WebP avec fallback, lazy/eager selon `priority`.
 * STRUCTURE :
 *   - Sélection d'asset : `preferredType` puis chaque `fallbackTypes`
 *   - Si aucun asset : `PlaceholderImage` (gradient + nom/initiale)
 *   - Sinon : `<picture>` avec sources AVIF + WebP + `<img>` fallback
 *   - `BlurhashBackground` en absolute fill pendant `!loaded`, fade-out au load
 * DEPS :
 *   - `buildVariantSrcset` + `DEFAULT_SIZES` (lib/imageVariants)
 *   - `BlurhashBackground`, `PlaceholderImage` (composants frères)
 */
export function GameImage({
  slug,
  name,
  assets,
  preferredType = "LIBRARY",
  fallbackTypes,
  placeholderVariant = "name",
  aspectRatio = "portrait",
  sizes,
  className,
  priority = false,
}: GameImageProps) {
  // Cherche `preferredType` en premier, puis les `fallbackTypes` dans
  // l'ordre. Retourne le 1er asset trouvé ou undefined → placeholder.
  const asset = (() => {
    const types = [preferredType, ...(fallbackTypes ?? [])];
    for (const t of types) {
      const found = assets?.find((a) => a.type === t);
      if (found) return found;
    }
    return undefined;
  })();
  const [loaded, setLoaded] = useState(false);

  if (!asset) {
    return (
      <PlaceholderImage
        slug={slug}
        name={name}
        aspectRatio={aspectRatio}
        className={className}
        variant={placeholderVariant}
      />
    );
  }

  const avifSrcset = buildVariantSrcset(asset, "avif");
  const webpSrcset = buildVariantSrcset(asset, "webp");
  const resolvedSizes = sizes ?? DEFAULT_SIZES[aspectRatio];
  const dimensions = ASPECT_DIMENSIONS[aspectRatio];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg bg-bg-elevated",
        ASPECT_CLASSES[aspectRatio],
        className,
      )}
    >
      {asset.blurhash && !loaded && (
        <BlurhashBackground
          hash={asset.blurhash}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {/* Ordre important : le navigateur prend la première <source> qu'il sait
          décoder. AVIF en premier (~30% plus léger), WebP en fallback, <img>
          pour les très vieux navigateurs (Safari < 14, IE). */}
      <picture>
        {avifSrcset && <source type="image/avif" srcSet={avifSrcset} sizes={resolvedSizes} />}
        {webpSrcset && <source type="image/webp" srcSet={webpSrcset} sizes={resolvedSizes} />}
        <img
          src={asset.image}
          alt={asset.alt_text || name}
          width={dimensions.width}
          height={dimensions.height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={cn(
            "relative size-full object-cover transition-opacity duration-200",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      </picture>
    </div>
  );
}
