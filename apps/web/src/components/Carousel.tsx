import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CAROUSEL_SCROLL_AMOUNT } from "@/lib/dimensions";
import { GameCard } from "./GameCard";
import { SkeletonCard } from "./Skeleton";

type Game = components["schemas"]["Game"];

interface CarouselProps {
  games: Game[];
  isLoading?: boolean;
}

export function Carousel({ games, isLoading = false }: CarouselProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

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
    <div className="group relative">
      <div
        ref={scrollRef}
        onScroll={updateArrows}
        className="no-scrollbar flex gap-3 overflow-x-auto scroll-smooth px-4 sm:gap-4 sm:px-6 lg:px-8"
      >
        {games.map((game) => (
          <div key={game.id} className="w-[140px] shrink-0 sm:w-[160px]">
            <GameCard slug={requireSlug(game)} name={game.name} assets={game.assets} />
          </div>
        ))}
      </div>

      {/* Flèches au hover (desktop md+) */}
      <button
        type="button"
        onClick={() => scrollBy(-CAROUSEL_SCROLL_AMOUNT)}
        className={cn(
          "absolute top-1/3 left-2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text shadow-lg transition-opacity md:flex",
          canScrollLeft ? "opacity-0 group-hover:opacity-100" : "pointer-events-none opacity-0",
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
          canScrollRight ? "opacity-0 group-hover:opacity-100" : "pointer-events-none opacity-0",
        )}
        aria-label="Suivant"
      >
        <ChevronRight size={22} strokeWidth={2} />
      </button>
    </div>
  );
}
