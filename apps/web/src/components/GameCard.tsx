import type { components } from "@gamestackr/api-types";
import { Play } from "lucide-react";
import { memo } from "react";
import { Link } from "react-router";
import { usePrefetchGame } from "@/api/queries";
import { cn } from "@/lib/cn";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];

interface GameCardProps {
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
 * Carte de jeu compacte pour les carousels (refonte design) — avec prefetch.
 *
 * WHY : utilisée dans les rows home + carousels franchise/studio/jeu. Refonte
 *   design "GameStackr Redesign" :
 *   - Poster propre au repos (rien ne flotte dessus) — laisse l'image
 *     respirer pendant le scan rapide
 *   - Au hover, méta-strip en bas : year + age rating (chips compacts, mono)
 *     + play mark central scale-in
 *   - Title sous le poster en truncate (cohérent avec une row dense)
 *   - Hover : translate-y-1 + halo accent (shadow-glow custom)
 *   Le prefetch au hover/focus charge la fiche jeu en cache avant que
 *   l'utilisateur clique → navigation instantanée si le hover > ~100ms.
 *   Wrappée dans `memo()` : un parent qui re-rend (HomeRow qui change
 *   d'index, Carousel triple-buffer qui shifte) n'oblige pas chaque card à
 *   se re-rendre — économie notable au scroll (mesuré React Profiler).
 * STRUCTURE :
 *   - `<Link>` wrapper avec onMouseEnter/onFocus prefetch
 *   - `group/card` nommé (évite cascade depuis un parent `group/carousel`)
 *   - Conteneur poster 2:3 :
 *     - GameImage portrait (background)
 *     - Inset vignette permanente pour la profondeur
 *     - Hover overlay (gradient bottom + meta chips + play mark)
 *   - Title sous poster
 * DEPS : `usePrefetchGame` (api/queries), `GameImage`, `cn`, `memo` React.
 */
function GameCardImpl({
  slug,
  name,
  assets,
  year,
  ageRating,
  className,
}: GameCardProps) {
  const prefetch = usePrefetchGame();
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
        // Lift discret au hover (4px), revert au click — pattern Apple TV
        // qui signale "ce truc est tactile" sans en faire trop.
        "transition-transform duration-300 ease-[var(--ease-out)]",
        "hover:-translate-y-1 active:translate-y-0",
        className,
      )}
    >
      <div
        className={cn(
          // Poster portrait 2:3 — proportion design system (Steam/IGDB),
          // optimale pour les covers de jeu (vertical-format majoritaire).
          "relative aspect-[2/3] overflow-hidden rounded-card bg-bg-card",
          // Box-shadow multi-layer du design : inset top white-04 (haut-light
          // micro-relief) + ring white-04 + drop-shadow opaque. Au hover :
          // ring white-12 + drop ×3 + halo accent (glow). `transition-shadow`
          // long pour matcher le translate-y duration.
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
          // GameImage rend déjà sa propre `rounded-lg` + `bg-bg-elevated` ;
          // on neutralise pour que le rounded vienne du wrapper et matcher
          // la box-shadow inset du design.
          className="size-full rounded-none"
        />

        {/* Inset vignette permanente pour profondeur + lisibilité texte :
         *  noir 50% en bas → transparent + radial bottom-center. Sous tous
         *  les overlays (z-1), au-dessus de l'image. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(to_top,rgba(0,0,0,0.5)_0%,rgba(0,0,0,0)_35%),radial-gradient(ellipse_at_50%_100%,rgba(0,0,0,0.35),transparent_70%)]"
        />

        {/* Hover overlay — gradient bottom plus marqué + meta chips. Skip
         *  complètement si aucun champ meta à afficher (juste assombrir
         *  pour le play mark). */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] flex flex-col justify-end p-3 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
          style={{
            background:
              "linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0) 55%)",
          }}
        >
          {year || ageRating ? (
            // Year à gauche, age rating à droite (justify-between). Si l'un
            // des deux manque, l'autre prend sa position naturelle (left si
            // year only, right si ageRating only) grâce au `ml-auto` sur le
            // wrapper rating.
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
                // `loading=lazy` sur l'icône — visible qu'au hover, pas la
                // peine de la fetcher au load initial.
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

        {/* Play mark center hover — scale-in spring, blanc opaque */}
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

      {/* Title sous le poster — 1 ligne ellipsis, font-medium */}
      <p className="mt-2.5 truncate font-medium text-[13px] text-text leading-[1.35] -tracking-[0.005em]">
        {name}
      </p>
    </Link>
  );
}

export const GameCard = memo(GameCardImpl);
