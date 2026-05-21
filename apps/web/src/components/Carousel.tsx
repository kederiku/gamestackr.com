import { getLoopSnapOffset, requireSlug, useTripleBuffer } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CAROUSEL_SCROLL_AMOUNT } from "@/lib/dimensions";
import { GameCard } from "./GameCard";
import { SkeletonCard } from "./Skeleton";

type Game = components["schemas"]["Game"];

interface CarouselProps {
  games: Game[];
  isLoading?: boolean;
  /** Appelée quand l'utilisateur approche du bord droit (~80%) ET qu'il y a une page suivante. */
  onLoadMore?: () => void;
  /** True tant qu'il y a une page suivante. */
  hasNextPage?: boolean;
  /** Bloque le déclenchement multiple de onLoadMore en parallèle. */
  isFetchingNextPage?: boolean;
  /** Active le seamless loop (triple-buffer) quand la pagination est épuisée
   *  ou absente. Default false : les listes statiques (ex: jeux d'une franchise
   *  sur la fiche détail) ne doivent pas boucler. */
  loop?: boolean;
}

/**
 * Carrousel horizontal de GameCard — modes pagination ou seamless loop.
 *
 * WHY : pattern réutilisé partout (HomeRow, fiche jeu "Plus de franchise",
 *   etc.). Deux modes selon le contexte : pagination quand on a une page
 *   suivante à fetch, ou loop infini quand le set est fini (UX "il y a
 *   toujours plus" sans bout visible).
 * STRUCTURE :
 *   - Mode pagination (`hasNextPage === true`) : rendu standard de `games`.
 *     `onLoadMore` déclenché à 80% du scroll droit (pre-fetch silencieux).
 *   - Mode seamless loop (`loop && !hasNextPage`) : rend `[...g, ...g, ...g]`
 *     via `useTripleBuffer`. Scroll démarre au 2e bloc. Snap silencieux au
 *     centre quand on touche les bords (`getLoopSnapOffset` → impression
 *     d'infini sans bout).
 *   - Flèches prev/next visibles tant que `canScrollLeft/Right`, masquées
 *     à la limite.
 *   - Skeleton si `isLoading`.
 * DEPS :
 *   - Props : `games`, `isLoading`, `onLoadMore`, `hasNextPage`,
 *     `isFetchingNextPage`, `loop`
 *   - `useTripleBuffer` + `getLoopSnapOffset` (api-client — logique loop)
 *   - `CAROUSEL_SCROLL_AMOUNT` (lib/dimensions)
 *   - Sous-composants : `GameCard`, `SkeletonCard`
 */
export function Carousel({
  games,
  isLoading = false,
  onLoadMore,
  hasNextPage = false,
  isFetchingNextPage = false,
  loop = false,
}: CarouselProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Triple-buffer partagé avec le Carousel mobile (data prep mémoïsé).
  // Le loop ne s'active que si la prop `loop` est true ET la pagination est
  // épuisée (`!hasNextPage`).
  const { renderedItems: renderedGames, isLooping } = useTripleBuffer(games, loop && !hasNextPage);

  // Position scrollLeft initiale en mode loop : début du 2e bloc.
  // useLayoutEffect pour éviter un flash visuel : on positionne avant le paint.
  // biome-ignore lint/correctness/useExhaustiveDependencies: games.length recalculé volontairement (re-snap au changement de set)
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !isLooping) return;
    const blockWidth = el.scrollWidth / 3;
    if (el.scrollLeft === 0) {
      el.scrollLeft = blockWidth;
    }
  }, [isLooping, games.length]);

  const updateArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateArrows();

    // Mode loop : snap silent quand on touche les bords du 2e bloc.
    if (isLooping) {
      const blockWidth = el.scrollWidth / 3;
      const target = getLoopSnapOffset(el.scrollLeft, blockWidth);
      if (target !== null) el.scrollLeft = target;
      return;
    }

    // Mode pagination : pré-fetch à 80% de la largeur scrollée.
    if (onLoadMore && hasNextPage && !isFetchingNextPage) {
      const scrolledRatio = (el.scrollLeft + el.clientWidth) / el.scrollWidth;
      if (scrolledRatio >= 0.8) {
        onLoadMore();
      }
    }
  }, [isLooping, onLoadMore, hasNextPage, isFetchingNextPage, updateArrows]);

  // Update arrows quand les games changent (page suivante chargée).
  // biome-ignore lint/correctness/useExhaustiveDependencies: dépend de games.length (recalcul après fetch)
  useEffect(() => {
    updateArrows();
  }, [updateArrows, games.length]);

  const scrollBy = (offset: number) => {
    scrollRef.current?.scrollBy({ left: offset, behavior: "smooth" });
  };

  if (isLoading && games.length === 0) {
    return (
      <div className="flex gap-3 overflow-x-auto px-4 sm:px-6 lg:px-8">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <SkeletonCard key={i} className="w-[140px] shrink-0 sm:w-[160px]" />
        ))}
      </div>
    );
  }

  return (
    // group nommé "carousel" pour éviter la collision avec le group de chaque
    // GameCard enfant (cf. GameCard.tsx). Sans cela, hover le carousel
    // activait `group-hover:shadow-2xl` sur TOUTES les cards en même temps.
    <div className="group/carousel relative">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        // - Pas de `scroll-smooth` ici : la classe ferait du `el.scrollLeft = X`
        //   (utilisé pour le snap silent du seamless loop) une animation visible.
        //   Le scroll utilisateur (touchpad / wheel) n'est PAS affecté par
        //   `scroll-behavior: smooth` de toute façon ; seul le scroll programmatique
        //   l'est. Les clics sur les flèches restent fluides via l'option
        //   `behavior: 'smooth'` explicite dans `scrollBy(...)` plus bas.
        // - `snap-x snap-proximity` (vs `mandatory`) : snap doux qui guide
        //   le geste sans verrouiller le scroll. Mandatory rendrait le scroll
        //   trop rigide en mode loop où on snap silent à la fin.
        // - `[mask-image:linear-gradient(...)]` : fade gradient sur les bords
        //   gauche/droite pour signaler visuellement qu'il y a du contenu
        //   hors-écran (à la place d'un dégradé absolu over l'image).
        className="no-scrollbar flex gap-3 overflow-x-auto scroll-px-4 px-4 py-3 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)] snap-x snap-proximity sm:gap-4 sm:px-6 sm:scroll-px-6 lg:px-8 lg:scroll-px-8"
      >
        {renderedGames.map((game, idx) => {
          // Key compound : en mode loop on rend 3× le même array, donc
          // `game.id` apparait 3×. On le rend unique en combinant avec le
          // bloc (idx / blockSize). idx-only suffirait mais le rule biome
          // bloque les array-index keys, on combine avec game.id.
          const block = Math.floor(idx / Math.max(games.length, 1));
          return (
            <div
              key={`${block}-${game.id}`}
              className="w-[140px] shrink-0 snap-start sm:w-[160px]"
            >
              <GameCard
                slug={requireSlug(game)}
                name={game.name}
                assets={game.assets}
                year={game.first_release_year}
                ageRating={game.primary_age_rating}
              />
            </div>
          );
        })}
      </div>

      {/* Flèches au hover (desktop md+) */}
      <button
        type="button"
        onClick={() => scrollBy(-CAROUSEL_SCROLL_AMOUNT)}
        className={cn(
          "absolute top-1/3 left-2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
          // En mode loop, les flèches sont toujours actives (cycle infini).
          isLooping || canScrollLeft
            ? "opacity-0 focus-visible:opacity-100 group-hover/carousel:opacity-100"
            : "pointer-events-none opacity-0",
        )}
        aria-label="Précédent"
      >
        <ChevronLeft size={22} strokeWidth={2} />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(CAROUSEL_SCROLL_AMOUNT)}
        className={cn(
          "absolute top-1/3 right-2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
          isLooping || canScrollRight
            ? "opacity-0 focus-visible:opacity-100 group-hover/carousel:opacity-100"
            : "pointer-events-none opacity-0",
        )}
        aria-label="Suivant"
      >
        <ChevronRight size={22} strokeWidth={2} />
      </button>
    </div>
  );
}
