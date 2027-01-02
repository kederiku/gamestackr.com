import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { Play } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { createOneShotObserver } from "@/lib/observeOnce";
import { GameImage } from "./GameImage";

// Anticiper deux cartes devant le bord du carrousel. Les navigateurs sans
// scrollMargin déclenchent au bord du conteneur masqué.
const nearPoster = createOneShotObserver({ rootMargin: "600px 320px", scrollMargin: "0px 320px" });

function DeferredArtwork({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el) return nearPoster(el, () => setReady(true));
  }, []);
  return ready ? children : <div ref={ref} className="size-full" />;
}

export interface GamePosterProps {
  slug: string;
  illustrationIndex?: number;
  name: string;
  assets?: components["schemas"]["Asset"][];
  year?: number | null;
  category?: components["schemas"]["CategoryEnum"] | null;
  className?: string;
  sizes?: string;
  deferImage?: boolean;
}

/** Aucun accès aux données ici. Seuls les carrousels amorcent les fiches au survol. */
export function GamePoster({
  slug,
  illustrationIndex,
  name,
  assets,
  year,
  category,
  className,
  sizes,
  deferImage,
  onIntent,
  playHref,
  playlistName,
}: GamePosterProps & { onIntent?: () => void; playHref?: string; playlistName?: string }) {
  const categoryLabel = category && CATEGORY_LABELS[category];
  const series = playlistName?.startsWith(`${name} — `)
    ? playlistName.slice(name.length + 3)
    : playlistName;
  const subtitle = series && series !== name ? series : null;
  const artwork = (
    <GameImage
      sizes={sizes}
      slug={slug}
      illustrationIndex={illustrationIndex}
      name={name}
      assets={assets}
      fallbackTypes={["KEY_ART", "HERO", "BANNER"]}
      className="size-full rounded-none transition-transform duration-(--duration-slow) motion-safe:group-hover/card:scale-[1.04] motion-safe:group-focus-visible/card:scale-[1.04] motion-safe:group-active/card:scale-100"
    />
  );
  return (
    <Link
      to={playHref ?? `/games/${slug}`}
      aria-label={
        playHref
          ? `Regarder le let's play de ${name}${subtitle ? ` — ${subtitle}` : ""}`
          : undefined
      }
      onMouseEnter={onIntent}
      onFocus={onIntent}
      className={cn("group/card block min-w-0 rounded-card", className)}
    >
      <div
        aria-hidden="true"
        className="relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card transition-shadow group-hover/card:ring-2 group-hover/card:ring-accent"
      >
        {deferImage ? <DeferredArtwork>{artwork}</DeferredArtwork> : artwork}
        {playHref && (
          <span className="absolute bottom-3 left-3 grid size-9 place-items-center rounded-full bg-bg/90 text-accent transition-colors group-hover/card:bg-accent group-hover/card:text-on-accent group-focus-visible/card:bg-accent group-focus-visible/card:text-on-accent">
            <Play size={16} fill="currentColor" />
          </span>
        )}
      </div>
      <p className="mt-2.5 line-clamp-2 font-semibold text-sm text-text leading-snug transition-colors group-hover/card:text-accent group-focus-visible/card:text-accent group-active/card:text-accent">
        {name}
      </p>
      {subtitle ? (
        <p className="mt-1 line-clamp-2 wrap-anywhere text-sm text-text-muted">{subtitle}</p>
      ) : year || categoryLabel ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-text-dim text-xs tabular-nums">
          {year ? <span>{year}</span> : null}
          {categoryLabel ? (
            <span
              data-kind="category"
              className="rounded bg-bg-chip px-1.5 py-0.5 font-medium text-text-muted text-xs"
            >
              {categoryLabel}
            </span>
          ) : null}
        </div>
      ) : null}
    </Link>
  );
}
