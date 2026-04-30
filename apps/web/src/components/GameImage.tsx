import type { components } from "@gamestackr/api-types";
import { cn } from "@/lib/cn";
import { PlaceholderImage } from "./PlaceholderImage";

type Asset = components["schemas"]["Asset"];
type AssetType = components["schemas"]["TypeEnum"];
type AspectRatio = "portrait" | "landscape" | "square";

interface GameImageProps {
  slug: string;
  name: string;
  assets?: Asset[];
  preferredType?: AssetType;
  aspectRatio?: AspectRatio;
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
  className,
}: GameImageProps) {
  const asset = assets?.find((a) => a.type === preferredType);

  if (!asset) {
    return (
      <PlaceholderImage slug={slug} name={name} aspectRatio={aspectRatio} className={className} />
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg bg-bg-elevated",
        ASPECT_CLASSES[aspectRatio],
        className,
      )}
    >
      <img
        src={asset.image}
        alt={asset.alt_text || name}
        loading="lazy"
        className="size-full object-cover"
      />
    </div>
  );
}
