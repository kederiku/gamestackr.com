import { cn } from "@/lib/cn";
import { colorFromString } from "@/lib/colors";

type AspectRatio = "portrait" | "landscape" | "square";

interface PlaceholderImageProps {
  slug: string;
  name: string;
  aspectRatio?: AspectRatio;
  className?: string;
  /** Rendu :
   *  - "name" (default) : nom complet du jeu centré (cards).
   *  - "initial" : 1ère lettre majuscule uniquement (icônes 40×40 etc.). */
  variant?: "name" | "initial";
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
  variant = "name",
}: PlaceholderImageProps) {
  const colors = colorFromString(slug);
  // Première lettre alpha-num majuscule (saute les espaces / chars spéciaux
  // type "The ..."). Fallback "?" si le nom est vide.
  const initial = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();

  return (
    <div
      className={cn("overflow-hidden rounded-lg", ASPECT_CLASSES[aspectRatio], className)}
      style={{
        background: `linear-gradient(135deg, ${colors.from} 0%, ${colors.to} 100%)`,
      }}
    >
      <div className="flex size-full items-center justify-center p-3">
        {variant === "initial" ? (
          <span className="text-shadow-card font-bold text-base text-white leading-none">
            {initial}
          </span>
        ) : (
          <span className="text-shadow-card text-center font-bold text-lg text-white">
            {name}
          </span>
        )}
      </div>
    </div>
  );
}
