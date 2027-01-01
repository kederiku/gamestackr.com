import { cn } from "@/lib/cn";
import type { AspectRatio } from "@/lib/imageVariants";

export const ASPECT_CLASSES: Record<AspectRatio, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

const SCENES = ["vista", "frost", "orbit", "maple", "station"] as const;
const COVER_COUNT = 24;

/** Un même slug garde son illustration dans la recherche, la grille et sa fiche. */
function artIndex(slug: string) {
  let index = 0;
  for (const char of slug) index = (index * 31 + char.charCodeAt(0)) >>> 0;
  return index;
}

interface PlaceholderImageProps {
  slug: string;
  name: string;
  aspectRatio?: AspectRatio;
  className?: string;
  variant?: "name" | "initial";
  priority?: boolean;
  sceneIndex?: number;
}

export function PlaceholderImage({
  slug,
  name,
  aspectRatio = "portrait",
  className,
  variant = "name",
  priority,
  sceneIndex,
}: PlaceholderImageProps) {
  const index = artIndex(slug);
  const landscape = aspectRatio === "landscape";
  const illustration = landscape
    ? SCENES[(sceneIndex ?? index) % SCENES.length]
    : `cover-${index % COVER_COUNT}`;

  return (
    <div
      className={cn(
        "@container relative overflow-hidden rounded-button bg-bg-chip",
        ASPECT_CLASSES[aspectRatio],
        className,
      )}
    >
      {variant === "initial" ? (
        <span className="grid size-full place-items-center font-bold text-accent text-base">
          {(name.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase()}
        </span>
      ) : (
        <>
          <img
            alt=""
            src={`/art/${illustration}.jpg`}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className={cn("size-full object-cover", landscape && "object-[72%_center]")}
          />
          {aspectRatio === "portrait" && (
            <span
              title="Illustration GameStackr"
              aria-hidden="true"
              className="absolute top-2 left-2 hidden size-6 rounded-md bg-bg/80 p-1 @min-[100px]:block"
            >
              <img src="/favicon.svg" alt="" width={16} height={16} />
            </span>
          )}
          <span className="sr-only">{name}</span>
        </>
      )}
    </div>
  );
}
