import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { memo } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];
type CategoryEnum = components["schemas"]["CategoryEnum"];

interface GameCardGridProps {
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
 * Carte de jeu pour les grilles catalogue (browse, hubs taxonomies, fiches).
 *
 * WHY : refonte "minimal+" (Apple TV / Netflix). Au repos, le poster est
 *   épuré mais informatif (année visible bas-gauche, chip catégorie haut-droite
 *   si DLC/Extension/etc.). Au hover, lift -4px + ring blanc subtil — pas
 *   d'overlay surchargé (plus de play mark central, plus de halo accent, plus
 *   de chips qui se superposent).
 *   Pas de prefetch ici (contrairement à `GameCard`) : la grille browse peut
 *   afficher 50-200 cards en scroll infini, prefetch au hover floodrait le
 *   réseau au passage du curseur.
 * STRUCTURE :
 *   - `<Link>` wrapper avec lift hover (translate-y-1)
 *   - `group/card` nommé (évite cascade depuis un parent `group`)
 *   - Conteneur poster 2:3 :
 *     - GameImage portrait
 *     - Vignette permanente (`.card-vignette` — utility partagée)
 *     - Chip catégorie absolute top-right (visible si ≠ MAIN_GAME)
 *     - Strip année absolute bottom-left (visible si présente)
 *   - Title en line-clamp-2 sous le poster (vs truncate dans `GameCard`)
 *   - Wrappée dans `memo()` : critique pour la perf — la grille browse peut
 *     afficher 200+ cards en scroll infini.
 * DEPS : `GameImage`, `Link` react-router, `cn`, `memo` React, `CATEGORY_LABELS`.
 */
function GameCardGridImpl({ slug, name, assets, year, category, className }: GameCardGridProps) {
  const categoryLabel = category ? CATEGORY_LABELS[category] : undefined;
  return (
    <Link
      to={`/games/${slug}`}
      className={cn(
        "group/card block",
        "transition-transform duration-200 ease-[var(--ease-out)]",
        "hover:-translate-y-1 active:translate-y-0",
        className,
      )}
    >
      <div
        className={cn(
          "relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card",
          // Ring discret au repos → plus marqué au hover. Tailwind v4 utilise
          // box-shadow pour `ring-*` → on transitionne sur box-shadow.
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

        {/* Vignette permanente — assombrit le bas du poster pour lisibilité année. */}
        <div
          aria-hidden="true"
          className="card-vignette pointer-events-none absolute inset-0 z-[1]"
        />

        {/* Chip catégorie haut-droite — visible uniquement si ≠ MAIN_GAME. */}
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

        {/* Chip année bas-gauche — même pattern que le chip catégorie
         *  (bg-black/55 + backdrop-blur) pour rester lisible même sur des
         *  covers très lumineuses en bas (sinon la vignette seule ne suffit
         *  pas). `aria-hidden` car l'info est redondante avec le contexte
         *  de navigation. */}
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

      {/* Title : line-clamp-2 (vs truncate sur GameCard) — la grille browse
       *  est plus aérée, lire le nom complet aide à la discovery. */}
      <p className="mt-2.5 line-clamp-2 font-medium text-[13px] text-text leading-[1.35] -tracking-[0.005em]">
        {name}
      </p>
    </Link>
  );
}

export const GameCardGrid = memo(GameCardGridImpl);
