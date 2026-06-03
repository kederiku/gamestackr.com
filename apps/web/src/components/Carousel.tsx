import { hasSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import useEmblaCarousel from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { GameCard } from "./GameCard";
import { SkeletonCard } from "./Skeleton";

type Game = components["schemas"]["Game"];

/** Ratio de scroll (0→1) au-delà duquel on pré-fetch la page suivante. */
const LOAD_MORE_THRESHOLD = 0.8;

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

  const options = useMemo(
    () => ({
      loop: isLooping,
      dragFree: true,
      align: "start" as const,
      // "auto" : les flèches sautent d'une page visible entière (≈ comportement
      // de l'ancien scrollBy multi-cartes).
      slidesToScroll: "auto" as const,
      // En loop, pas de containScroll (le wrap a besoin de tout l'espace) ;
      // sinon "trimSnaps" évite le vide en fin de liste.
      containScroll: (isLooping ? false : "trimSnaps") as false | "trimSnaps",
    }),
    [isLooping],
  );
  const plugins = useMemo(() => [WheelGesturesPlugin()], []);
  const [emblaRef, emblaApi] = useEmblaCarousel(options, plugins);

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setCanScrollPrev(emblaApi.canScrollPrev());
    setCanScrollNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect).on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect).off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  // Re-init quand le set de slides change (page suivante chargée) — Embla ne
  // détecte pas seul les changements d'enfants. Le changement de mode loop
  // est déjà géré via `options` (reInit auto sur changement d'options).
  // biome-ignore lint/correctness/useExhaustiveDependencies: reInit volontaire au changement du nombre de slides
  useEffect(() => {
    emblaApi?.reInit();
  }, [emblaApi, slides.length]);

  // Mode pagination : pré-fetch à 80% du scroll. Désactivé en loop (pas de bout).
  useEffect(() => {
    if (!emblaApi || isLooping) return;
    const onScroll = () => {
      if (!onLoadMore || !hasNextPage || isFetchingNextPage) return;
      if (emblaApi.scrollProgress() >= LOAD_MORE_THRESHOLD) onLoadMore();
    };
    emblaApi.on("scroll", onScroll);
    return () => {
      emblaApi.off("scroll", onScroll);
    };
  }, [emblaApi, isLooping, onLoadMore, hasNextPage, isFetchingNextPage]);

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
          {slides.map((game) => (
            <div key={game.id} className="min-w-0 shrink-0 grow-0 basis-[140px] sm:basis-[160px]">
              <GameCard
                slug={game.slug}
                name={game.name}
                assets={game.assets}
                year={game.first_release_year}
                category={game.category}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Flèches au hover (desktop md+) */}
      <button
        type="button"
        onClick={() => emblaApi?.scrollPrev()}
        className={cn(
          "absolute top-1/3 left-2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
          canScrollPrev
            ? "opacity-0 focus-visible:opacity-100 group-hover/carousel:opacity-100"
            : "pointer-events-none opacity-0",
        )}
        aria-label="Précédent"
      >
        <ChevronLeft size={22} strokeWidth={2} />
      </button>
      <button
        type="button"
        onClick={() => emblaApi?.scrollNext()}
        className={cn(
          "absolute top-1/3 right-2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
          canScrollNext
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
