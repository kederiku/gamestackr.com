import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { useMemo } from "react";
import type { UseEmblaRowOptions } from "@/lib/useEmblaRow";
import {
  CarouselSkeleton,
  CarouselTrack,
  carouselImageProps,
  POSTER_SLIDE_CLASS,
} from "./CarouselTrack";
import { GameCard } from "./GameCard";
import { coverIndices } from "./PlaceholderImage";

type Game = components["schemas"]["Game"];

interface CarouselProps extends UseEmblaRowOptions {
  games: Game[];
  label?: string;
  isLoading?: boolean;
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
  label,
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
  if (isLoading && games.length === 0) return <CarouselSkeleton />;

  return (
    <CarouselTrack
      label={label}
      loop={isLooping}
      onLoadMore={onLoadMore}
      hasNextPage={hasNextPage}
      isFetchingNextPage={isFetchingNextPage}
    >
      {slides.map((game, i) => (
        <li key={game.id} className={POSTER_SLIDE_CLASS}>
          <GameCard
            {...carouselImageProps(i)}
            slug={game.slug}
            illustrationIndex={covers[i]}
            name={game.name}
            assets={game.assets}
            year={game.first_release_year}
            category={game.category}
          />
        </li>
      ))}
    </CarouselTrack>
  );
}
