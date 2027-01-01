import { cn } from "@/lib/cn";
import { SCENES } from "@/lib/gameScene";
import type { AspectRatio } from "@/lib/imageVariants";

export const ASPECT_CLASSES: Record<AspectRatio, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

const COVER_COUNT = 24;

/** Le slug définit le premier choix, y compris au rendu serveur. */
function artIndex(slug: string) {
  let index = 0;
  for (const char of slug) index = (index * 31 + char.charCodeAt(0)) >>> 0;
  return index;
}

/** Résoudre les collisions dans l’ordre de lecture. Ajouter une page ne modifie
 * jamais les visuels des pages précédentes. Les images du catalogue restent prioritaires. */
export function coverIndices(games: readonly { slug?: string | null }[]) {
  const recent: number[] = [];
  return games.map(({ slug }) => {
    let candidate = artIndex(slug ?? "") % COVER_COUNT;
    while (recent.includes(candidate)) candidate = (candidate + 1) % COVER_COUNT;
    recent.push(candidate);
    // Garder les 12 plus récentes pour éviter les répétitions en bord de page.
    if (recent.length === COVER_COUNT) recent.splice(0, COVER_COUNT / 2);
    return candidate;
  });
}

interface PlaceholderImageProps {
  slug: string;
  name: string;
  aspectRatio?: AspectRatio;
  className?: string;
  variant?: "name" | "initial";
  priority?: boolean;
  illustrationIndex?: number;
}

export function PlaceholderImage({
  slug,
  name,
  aspectRatio = "portrait",
  className,
  variant = "name",
  priority,
  illustrationIndex,
}: PlaceholderImageProps) {
  const index = illustrationIndex ?? artIndex(slug);
  const landscape = aspectRatio === "landscape";
  const illustration = landscape ? SCENES[index % SCENES.length] : `cover-${index % COVER_COUNT}`;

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
              className="absolute top-2 left-2 hidden size-6 rounded-md bg-bg/60 p-1 @min-[100px]:block"
            >
              <img
                src="/favicon.svg"
                alt=""
                width={16}
                height={16}
                className="opacity-90 grayscale"
              />
            </span>
          )}
          <span className="sr-only">{name}</span>
        </>
      )}
    </div>
  );
}
