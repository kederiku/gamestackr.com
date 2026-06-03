import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { memo } from "react";
import { Link } from "react-router";
import { usePrefetchGame } from "@/api/queries";
import { cn } from "@/lib/cn";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];
type CategoryEnum = components["schemas"]["CategoryEnum"];

interface GameCardProps {
  slug: string;
  name: string;
  assets?: Asset[];
  /** Année de sortie — affichée en strip discrète bas-gauche du poster (toujours visible). */
  year?: number | null;
  /** Catégorie du jeu — chip discret haut-droite si différent de `MAIN_GAME`. */
  category?: CategoryEnum | null;
  className?: string;
}

/**
 * Carte de jeu compacte pour les carousels — avec prefetch.
 *
 * WHY : refonte "minimal+" (Apple TV / Netflix). Au repos, le poster est
 *   épuré mais informatif (année visible bas-gauche, chip catégorie haut-droite
 *   si DLC/Extension/etc.). Au hover, lift -4px + ring blanc subtil — pas
 *   d'overlay surchargé (plus de play mark central, plus de halo accent).
 *   Le prefetch au hover/focus charge la fiche jeu en cache avant que
 *   l'utilisateur clique → navigation instantanée si le hover > ~100ms.
 *   Wrappée dans `memo()` : un parent qui re-rend (HomeRow qui change
 *   d'index, Carousel triple-buffer qui shifte) n'oblige pas chaque card à
 *   se re-rendre — économie notable au scroll (mesuré React Profiler).
 * STRUCTURE :
 *   - `<Link>` wrapper avec onMouseEnter/onFocus prefetch
 *   - `group/card` nommé (évite cascade depuis un parent `group/carousel`)
 *   - Conteneur poster 2:3 :
 *     - GameImage portrait
 *     - Vignette permanente (`.card-vignette`)
 *     - Chip catégorie absolute top-right (si ≠ MAIN_GAME)
 *     - Strip année absolute bottom-left (si présente)
 *   - Title sous le poster en truncate
 * DEPS : `usePrefetchGame` (api/queries), `GameImage`, `cn`, `memo` React,
 *   `CATEGORY_LABELS`.
 */
function GameCardImpl({ slug, name, assets, year, category, className }: GameCardProps) {
  const prefetch = usePrefetchGame();
  const categoryLabel = category ? CATEGORY_LABELS[category] : undefined;
  return (
    <Link
      to={`/games/${slug}`}
      onMouseEnter={() => prefetch(slug)}
      onFocus={() => prefetch(slug)}
      className={cn(
        // group nommé "card" pour ne pas réagir au hover d'un parent qui a
        // lui-même un `group` (ex: Carousel utilise group/carousel pour ses
        // flèches). Voir Carousel.tsx pour le contexte.
        "group/card block",
        // Lift discret au hover (4px) — pattern Apple TV.
        "transition-transform duration-200 ease-[var(--ease-out)]",
        "hover:-translate-y-1 active:translate-y-0",
        className,
      )}
    >
      <div
        className={cn(
          "relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card",
          "ring-1 ring-white/[0.06]",
          "transition-[box-shadow] duration-200 ease-[var(--ease-out)]",
          "group-hover/card:ring-white/[0.14]",
        )}
      >
        <GameImage
          slug={slug}
          name={name}
          assets={assets}
          aspectRatio="portrait"
          className="size-full rounded-none"
        />

        <div
          aria-hidden="true"
          className="card-vignette pointer-events-none absolute inset-0 z-[1]"
        />

        {categoryLabel ? (
          <span
            data-kind="category"
            className={cn(
              "absolute top-2 right-2 z-[2]",
              "rounded-pill bg-black/55 px-1.5 py-px backdrop-blur-sm",
              "font-medium font-mono text-[10px] text-text uppercase tracking-[0.06em]",
            )}
          >
            {categoryLabel}
          </span>
        ) : null}

        {year ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute bottom-2 left-2 z-[2]",
              "rounded-pill bg-black/55 px-1.5 py-px backdrop-blur-sm",
              "font-mono text-[10px] text-text tabular-nums tracking-[0.02em]",
            )}
          >
            {year}
          </span>
        ) : null}
      </div>

      {/* Title sous le poster — 1 ligne ellipsis, font-medium */}
      <p className="mt-2.5 truncate font-medium text-[13px] text-text leading-[1.35] -tracking-[0.005em]">
        {name}
      </p>
    </Link>
  );
}

export const GameCard = memo(GameCardImpl);
