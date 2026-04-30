import type { components } from "@gamestackr/api-types";
import { Image } from "expo-image";
import { View } from "react-native";
import { PlaceholderImage } from "./PlaceholderImage";

type Asset = components["schemas"]["Asset"];
type AssetType = components["schemas"]["TypeEnum"];

interface GameImageProps {
  slug: string;
  name: string;
  assets?: Asset[];
  preferredType?: AssetType;
  aspectRatio?: "portrait" | "landscape" | "square";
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
 */
export function GameImage({
  slug,
  name,
  assets,
  preferredType = "LIBRARY",
  aspectRatio = "portrait",
  className,
}: GameImageProps) {
  const asset = assets?.find((a) => a.type === preferredType);

  if (!asset) {
    return (
      <PlaceholderImage slug={slug} name={name} aspectRatio={aspectRatio} className={className} />
    );
  }

  return (
    <View
      className={`overflow-hidden rounded-lg bg-bg-elevated ${ASPECT_CLASSES[aspectRatio]} ${
        className ?? ""
      }`}
    >
      <Image
        source={asset.image}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        transition={200}
        cachePolicy="memory-disk"
        accessibilityLabel={asset.alt_text || name}
      />
    </View>
  );
}
