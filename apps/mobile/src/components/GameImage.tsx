import type { components } from "@gamestackr/api-types";
import { Image } from "expo-image";
import { View } from "react-native";
import { pickAssetSource } from "@/lib/imageVariants";
import { PlaceholderImage } from "./PlaceholderImage";

type Asset = components["schemas"]["Asset"];
type AssetType = components["schemas"]["AssetTypeEnum"];

interface GameImageProps {
  slug: string;
  name: string;
  assets?: Asset[];
  preferredType?: AssetType;
  aspectRatio?: "portrait" | "landscape" | "square";
  /** Largeur visée à l'écran en pts. Détermine la variante demandée à l'API
   *  (multipliée par le PixelRatio du device). Défaut : 320 (carousel/grille). */
  targetWidth?: number;
  className?: string;
}

const ASPECT_CLASSES: Record<NonNullable<GameImageProps["aspectRatio"]>, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

/**
 * Affiche l'image asset du type demandé (LIBRARY par défaut). Tombe sur
 * PlaceholderImage coloré si aucun asset du type n'est disponible.
 *
 * Choisit automatiquement la variante WebP adaptée à la dimension cible et
 * affiche le blurhash en placeholder pendant le chargement.
 */
export function GameImage({
  slug,
  name,
  assets,
  preferredType = "LIBRARY",
  aspectRatio = "portrait",
  targetWidth = 320,
  className,
}: GameImageProps) {
  const asset = assets?.find((a) => a.type === preferredType);

  if (!asset) {
    return (
      <PlaceholderImage slug={slug} name={name} aspectRatio={aspectRatio} className={className} />
    );
  }

  const source = pickAssetSource(asset, targetWidth);
  const placeholder = asset.blurhash ? { blurhash: asset.blurhash } : undefined;

  return (
    <View
      className={`overflow-hidden rounded-lg bg-bg-elevated ${ASPECT_CLASSES[aspectRatio]} ${
        className ?? ""
      }`}
    >
      <Image
        source={source}
        placeholder={placeholder}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        transition={200}
        cachePolicy="memory-disk"
        accessibilityLabel={asset.alt_text || name}
      />
    </View>
  );
}
