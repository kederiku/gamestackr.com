import { cn } from "@/lib/cn";
import { colorFromString } from "@/lib/colors";

type AspectRatio = "portrait" | "landscape" | "square";

interface PlaceholderImageProps {
  slug: string;
  name: string;
  aspectRatio?: AspectRatio;
  className?: string;
}

const ASPECT_CLASSES: Record<AspectRatio, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

export function PlaceholderImage({
  slug,
  name,
  aspectRatio = "portrait",
  className,
}: PlaceholderImageProps) {
  const colors = colorFromString(slug);

  return (
    <div
      className={cn("overflow-hidden rounded-lg", ASPECT_CLASSES[aspectRatio], className)}
      style={{
        background: `linear-gradient(135deg, ${colors.from} 0%, ${colors.to} 100%)`,
      }}
    >
      <div className="flex size-full items-center justify-center p-3">
        <span className="text-shadow-card text-center font-bold text-lg text-white">{name}</span>
      </div>
    </div>
  );
}
