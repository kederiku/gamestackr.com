import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useMemo } from "react";
import { CarouselArrows } from "@/components/CarouselArrows";

import { useEmblaRow } from "@/lib/useEmblaRow";
import { GameCard } from "./GameCard";
import { coverIndices } from "./PlaceholderImage";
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
  /** Active le seamless loop quand la pagination est épuisée ou absente.
   *  Default false : les listes statiques (ex: jeux d'une franchise sur la
   *  fiche détail) ne doivent pas boucler. */
  loop?: boolean;
}

/**
 * Carrousel horizontal de GameCard — modes pagination ou seamless loop.
 *
 * WHY : pattern réutilisé partout (HomeRow, fiche jeu "Plus de franchise"…).
 *   Basé sur Embla : le loop infini et le snap d'edge sont gérés par la lib
 *   (fini la logique de triple-buffer maison côté web, source des anciens bugs
 *   de boucle). Le plugin wheel-gestures conserve le scroll au trackpad/molette.
 * STRUCTURE :
 *   - Mode pagination (`hasNextPage === true`) : `onLoadMore` déclenché à 80%
 *     du scroll (event `scroll` d'Embla → `scrollProgress()`).
 *   - Mode seamless loop (`loop && !hasNextPage`) : `loop: true` d'Embla.
 *   - Flèches prev/next : `scrollPrev/Next` (slidesToScroll "auto" = saut d'une
 *     "page" visible). Masquées aux bords hors loop.
 *   - Skeleton si `isLoading`.
 * NB : le Carousel mobile (apps/mobile) garde sa propre implémentation FlatList
 *   + `useTripleBuffer` (pas de lib DOM en React Native).
 */
export function Carousel({
  games,
  isLoading = false,
  onLoadMore,
  hasNextPage = false,
  isFetchingNextPage = false,
  loop = false,
}: CarouselProps) {
  const isLooping = loop && !hasNextPage;

  // Garde défensif : un jeu sans slug ferait un lien cassé. On le filtre plutôt
  // que de throw au rendu (le slug est read-only DRF, donc présent en pratique).
  const slides = useMemo(() => games.filter(hasSlug), [games]);

  const covers = useMemo(() => coverIndices(slides), [slides]);
  const { emblaRef, ...arrows } = useEmblaRow({
    loop: isLooping,
    slideCount: slides.length,
    onLoadMore,
    hasNextPage,
    isFetchingNextPage,
  });

  if (isLoading && games.length === 0) {
    return (
      <div className="flex gap-3 overflow-x-auto px-4 sm:px-6 lg:px-8">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <SkeletonCard key={i} className="w-[132px] shrink-0 sm:w-[164px] xl:w-[184px]" />
        ))}
      </div>
    );
  }

  return (
    // group nommé "carousel" pour éviter la collision avec le group de chaque
    // GameCard enfant (cf. GameCard.tsx).
    <div className="group/carousel relative">
      {/* Viewport Embla (overflow caché). Le masque dégradé signale le contenu
          hors-écran sur les bords. */}
      <div
        ref={emblaRef}
        className="overflow-hidden px-4 py-3 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)] sm:px-6 lg:px-8"
      >
        {/* Container Embla */}
        <div className="flex gap-3 sm:gap-4">
          {slides.map((game, i) => (
            <div
              key={game.id}
              className="min-w-0 shrink-0 grow-0 basis-[132px] sm:basis-[164px] xl:basis-[184px]"
            >
              <GameCard
                slug={game.slug}
                illustrationIndex={covers[i]}
                name={game.name}
                assets={game.assets}
                year={game.first_release_year}
                category={game.category}
              />
            </div>
          ))}
        </div>
      </div>

      <CarouselArrows {...arrows} />
    </div>
  );
}
