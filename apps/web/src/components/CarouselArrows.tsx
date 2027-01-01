import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import type { useEmblaRow } from "@/lib/useEmblaRow";

type ArrowProps = Omit<ReturnType<typeof useEmblaRow>, "emblaRef">;

/** Le défilement tactile reste natif. Une flèche en butée sort aussi de la tabulation. */
export function CarouselArrows({
  canScrollPrev,
  canScrollNext,
  scrollPrev,
  scrollNext,
}: ArrowProps) {
  const button =
    "absolute top-[40%] hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated text-text shadow-popover transition-colors hover:bg-accent hover:text-on-accent disabled:invisible md:flex";
  return (
    <>
      <button
        type="button"
        className={cn(button, "left-1")}
        onClick={scrollPrev}
        disabled={!canScrollPrev}
        aria-label="Précédent"
      >
        <ChevronLeft size={22} aria-hidden />
      </button>
      <button
        type="button"
        className={cn(button, "right-1")}
        onClick={scrollNext}
        disabled={!canScrollNext}
        aria-label="Suivant"
      >
        <ChevronRight size={22} aria-hidden />
      </button>
    </>
  );
}
