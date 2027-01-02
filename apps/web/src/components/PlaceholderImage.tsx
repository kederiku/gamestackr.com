import { cn } from "@/lib/cn";
import { SCENES } from "@/lib/gameScene";
import { type AspectRatio, DEFAULT_SIZES } from "@/lib/imageVariants";

export const ASPECT_CLASSES: Record<AspectRatio, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

const COVER_COUNT = 24;
// Indiquer une largeur stable dès le HTML. Avec « auto », le navigateur peut
// demander la grande jaquette puis la petite après application du CSS.
const COVER_SIZES = "(max-width: 400px) 168px, (min-width: 640px) 200px, 50vw";

interface CoverGame {
  slug?: string | null;
  genres?: readonly { slug?: string | null }[];
}

// Par ordre de spécificité. Les numéros suivent les planches de docs/superpowers/art-web.md.
const themes: [string[], number[]][] = [
  [
    ["horror", "survival-horror"],
    [4, 5, 15, 18, 22],
  ],
  [["racing"], [14, 6, 17]],
  [
    ["space", "sci-fi", "fps", "shooter"],
    [1, 3, 6, 17, 18],
  ],
  [
    ["fighting", "hack-and-slash", "souls-like"],
    [12, 10, 2, 5, 16],
  ],
  [
    ["rpg", "jrpg", "mmo"],
    [2, 5, 10, 11, 12, 16, 21],
  ],
  [
    ["platformer", "puzzle"],
    [8, 15, 19, 20, 21],
  ],
  [
    ["survival", "stealth"],
    [4, 7, 9, 15, 18, 23],
  ],
  [
    ["adventure", "action-adventure", "open-world"],
    [0, 7, 8, 9, 11, 13, 15, 16, 20, 23],
  ],
];

function preferredCovers(genres: CoverGame["genres"]) {
  if (!Array.isArray(genres) || !genres.length) return;
  return themes.find(([kinds]) => genres.some((genre) => kinds.includes(genre?.slug)))?.[1];
}

/** Le slug définit le premier choix, y compris au rendu serveur. */
function artIndex(slug: string) {
  let index = 0;
  for (const char of slug) index = (index * 31 + char.charCodeAt(0)) >>> 0;
  return index;
}

/** Résoudre les collisions dans l’ordre de lecture. Ajouter une page ne modifie
 * jamais les visuels des pages précédentes. Les images du catalogue restent prioritaires. */
export function coverIndices(games: readonly CoverGame[]) {
  const recent: number[] = [];
  return games.map(({ slug, genres }) => {
    const seed = artIndex(slug ?? "");
    const pool = preferredCovers(genres);
    // Garder le même premier choix d'une liste à l'autre, sauf doublon visible.
    let candidate = seed % COVER_COUNT;
    if (pool) {
      for (let offset = 0; offset < pool.length; offset++) {
        const cover = pool[(seed + offset) % pool.length];
        if (cover !== undefined && !recent.includes(cover)) {
          candidate = cover;
          break;
        }
      }
    }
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
  sizes?: string;
  illustrationIndex?: number;
}

export function PlaceholderImage({
  slug,
  name,
  aspectRatio = "portrait",
  className,
  variant = "name",
  priority,
  sizes,
  illustrationIndex,
}: PlaceholderImageProps) {
  const index = illustrationIndex ?? artIndex(slug);
  const landscape = aspectRatio === "landscape";
  const illustration = landscape ? SCENES[index % SCENES.length] : `cover-${index % COVER_COUNT}`;

  const base = `/art/${illustration}`;
  const width = landscape ? (illustration === "orbit" ? 1938 : 1942) : 284;
  const height = landscape ? (illustration === "orbit" ? 811 : 809) : 426;
  // Un seul img pour que le preload généré en SSR reprenne les mêmes candidats.
  const srcSet = landscape
    ? `${base}-720.webp 720w, ${base}-1280.webp 1280w, ${base}.jpg ${width}w`
    : `${base}-96.webp 96w, ${base}-168.webp 168w, ${base}-284.webp 284w`;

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
            key={base}
            src={`${base}.jpg`}
            srcSet={srcSet}
            sizes={sizes ?? (aspectRatio === "portrait" ? COVER_SIZES : DEFAULT_SIZES[aspectRatio])}
            width={width}
            height={height}
            onError={({ currentTarget }) => currentTarget.removeAttribute("srcset")}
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
