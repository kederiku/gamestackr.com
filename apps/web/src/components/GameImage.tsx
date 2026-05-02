import type { components } from "@gamestackr/api-types";
import { useState } from "react";
import { cn } from "@/lib/cn";
import {
  type AspectRatio,
  buildVariantSrcset,
  DEFAULT_SIZES,
} from "@/lib/imageVariants";
import { BlurhashBackground } from "./BlurhashBackground";
import { PlaceholderImage } from "./PlaceholderImage";

type Asset = components["schemas"]["Asset"];
type AssetType = components["schemas"]["TypeEnum"];

interface GameImageProps {
  slug: string;
  name: string;
  assets?: Asset[];
  preferredType?: AssetType;
  aspectRatio?: AspectRatio;
  /** Override l'attribut `sizes` (média queries → largeur rendue). */
  sizes?: string;
  className?: string;
}

const ASPECT_CLASSES: Record<AspectRatio, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

export function GameImage({
  slug,
  name,
  assets,
  preferredType = "LIBRARY",
  aspectRatio = "portrait",
  sizes,
  className,
}: GameImageProps) {
  const asset = assets?.find((a) => a.type === preferredType);
  const [loaded, setLoaded] = useState(false);

  if (!asset) {
    return (
      <PlaceholderImage slug={slug} name={name} aspectRatio={aspectRatio} className={className} />
    );
  }

  const avifSrcset = buildVariantSrcset(asset, "avif");
  const webpSrcset = buildVariantSrcset(asset, "webp");
  const resolvedSizes = sizes ?? DEFAULT_SIZES[aspectRatio];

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
        {avifSrcset && (
          <source type="image/avif" srcSet={avifSrcset} sizes={resolvedSizes} />
        )}
        {webpSrcset && (
          <source type="image/webp" srcSet={webpSrcset} sizes={resolvedSizes} />
        )}
        <img
          src={asset.image}
          alt={asset.alt_text || name}
          loading="lazy"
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
