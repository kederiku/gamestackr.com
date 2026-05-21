import type { components } from "@gamestackr/api-types";
import { Play } from "lucide-react";
import { memo } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];

interface GameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  /** Année de sortie — chip meta affichée en bas au hover. Skip si absent. */
  year?: number | null;
  /** Age rating compact — chip meta en bas au hover. Si `image` présent, on
   *  affiche l'icône officielle (PEGI 18 logo, etc.) ; sinon fallback sur le
   *  label texte ("PEGI 18"). `null` skip complètement le chip. */
  ageRating?: {
    label: string;
    image: string | null;
  } | null;
  className?: string;
}

/**
 * Carte de jeu pour les grilles catalogue (browse, hubs taxonomies, fiches).
 *
 * WHY : version distincte de `GameCard` (utilisé dans les carousels home /
 *   fiche jeu). Différences :
 *   1. **Pas de prefetch au hover** : une grille browse peut afficher 50-200
 *      cards. Si chacune prefetch au hover, scroller la grille flood le
 *      réseau (50 requêtes au passage du curseur). Trade-off accepté : un
 *      léger délai au clic vs un browse qui rame.
 *   2. **Nom en line-clamp-2** (vs truncate dans `GameCard`) : la grille
 *      browse a un layout plus aéré et l'info nom complet est cruciale en
 *      mode discovery. Truncate cacherait souvent l'info la plus importante.
 *   Sinon le pattern visuel est identique à `GameCard` (refonte design) :
 *   poster 2:3, vignette permanente, hover overlay avec year + age rating
 *   chips, play mark scale-in, halo accent au hover.
 *   Utilisé par : `apps/web/src/routes/browse.tsx` (mode grille), tous les
 *   `TaxonomyHubPage` (hubs taxonomies), `SectionGames` (jeux inclus dans une
 *   Collection), `RecentlyViewedRow` (rang "Vous regardiez").
 * STRUCTURE :
 *   - `<Link>` wrapper rounded-card + hover-lift translate-y
 *   - `group/card` nommé (évite cascade depuis un parent `group`)
 *   - Conteneur poster 2:3 :
 *     - GameImage portrait (background)
 *     - Inset vignette permanente pour la profondeur
 *     - Hover overlay (gradient bottom + meta chips year/age + play mark)
 *   - Title en line-clamp-2 sous poster
 *   - Wrappée dans `memo()` : critique pour la perf — la grille browse peut
 *     afficher 200+ cards en scroll infini, sans memo chaque changement
 *     de filtre/sort fait re-render TOUTES les cards même si leurs props
 *     n'ont pas changé. Avec memo, seules les nouvelles cards montent.
 * DEPS : `GameImage` (composant frère), `Link` react-router, `memo` React.
 */
function GameCardGridImpl({
  slug,
  name,
  assets,
  year,
  ageRating,
  className,
}: GameCardGridProps) {
  return (
    <Link
      to={`/games/${slug}`}
      className={cn(
        // group nommé "card" (vs `group` simple) pour éviter la cascade quand
        // la grille est rendue dans un parent qui a lui-même un `group`. Même
        // pattern qu'on a appliqué à GameCard pour le bug du carousel.
        "group/card block",
        "transition-transform duration-300 ease-[var(--ease-out)]",
        "hover:-translate-y-1 active:translate-y-0",
        className,
      )}
    >
      <div
        className={cn(
          "relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card",
          // Box-shadow multi-layer du design : inset top white-04 + ring
          // white-04 + drop-shadow opaque. Au hover : ring white-12 + drop ×3
          // + halo accent (glow).
          "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04),0_0_0_1px_rgba(255,255,255,0.04),0_8px_24px_-10px_rgba(0,0,0,0.6)]",
          "transition-shadow duration-300 ease-[var(--ease-out)]",
          "group-hover/card:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_0_0_1px_rgba(255,255,255,0.12),0_24px_48px_-12px_rgba(0,0,0,0.8),0_0_32px_-8px_var(--color-accent-ring)]",
        )}
      >
        <GameImage
          slug={slug}
          name={name}
          assets={assets}
          aspectRatio="portrait"
          className="size-full rounded-none"
        />

        {/* Vignette permanente pour profondeur + lisibilité texte */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(to_top,rgba(0,0,0,0.5)_0%,rgba(0,0,0,0)_35%),radial-gradient(ellipse_at_50%_100%,rgba(0,0,0,0.35),transparent_70%)]"
        />

        {/* Hover overlay — gradient bottom marqué + meta chips */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] flex flex-col justify-end p-3 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
          style={{
            background:
              "linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0) 55%)",
          }}
        >
          {year || ageRating ? (
            // Year à gauche, age rating à droite (justify-between). `ml-auto`
            // sur le wrapper rating gère le cas year-only (left) / rating-only
            // (right) sans condition supplémentaire.
            <div className="flex items-center justify-between gap-1">
              {year ? (
                <span className="rounded-[6px] border border-white/10 bg-black/55 px-1.5 py-0.5 font-medium font-mono text-[10px] text-white tracking-[0.04em] backdrop-blur-md">
                  {year}
                </span>
              ) : null}
              {ageRating ? (
                // Chip rating : icône officielle (si dispo) + label texte
                // toujours présent. Combinés dans un même container pour que
                // le visuel soit lu comme une seule unité ("[PEGI logo] 18").
                <div className="ml-auto inline-flex items-center gap-1 rounded-[6px] border border-white/10 bg-black/55 py-0.5 pl-0.5 pr-1.5 backdrop-blur-md">
                  {ageRating.image ? (
                    <img
                      src={ageRating.image}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-[16px] w-auto rounded-[3px] bg-white/95 px-0.5"
                    />
                  ) : null}
                  <span className="font-medium font-mono text-[10px] text-white tracking-[0.04em]">
                    {ageRating.label}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Play mark center hover */}
        <span
          aria-hidden="true"
          className={cn(
            "-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 z-[3]",
            "flex size-[52px] items-center justify-center rounded-full bg-white/95 text-bg",
            "opacity-0 scale-[0.6] shadow-[0_8px_32px_rgba(0,0,0,0.5)]",
            "transition-[transform,opacity] duration-300 ease-[var(--ease-spring)]",
            "group-hover/card:scale-100 group-hover/card:opacity-100",
          )}
        >
          <Play size={22} strokeWidth={0} fill="currentColor" />
        </span>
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
