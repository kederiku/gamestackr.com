import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { useEmblaRow } from "@/lib/useEmblaRow";

type ArrowProps = Omit<ReturnType<typeof useEmblaRow>, "emblaRef" | "onKeyDown"> & {
  listId: string;
  label?: string;
};

/** Le défilement tactile reste natif. Une flèche en butée sort aussi de la tabulation. */
export function CarouselArrows({
  listId,
  label,
  canScrollPrev,
  canScrollNext,
  scrollPrev,
  scrollNext,
}: ArrowProps) {
  // Désactiver nativement le bouton au milieu d'une interaction renverrait le
  // focus au document. Attendre la sortie du focus pour masquer cette flèche.
  const [focused, setFocused] = useState<"prev" | "next" | null>(null);
  const button =
    "pressable absolute top-[40%] z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated text-text shadow-popover hover:not-aria-disabled:bg-accent hover:not-aria-disabled:text-on-accent disabled:invisible aria-disabled:text-text-dim focus-visible:ring-6 focus-visible:ring-bg";
  return (
    <>
      <button
        type="button"
        className={cn(button, "left-1")}
        onFocus={() => setFocused("prev")}
        onBlur={() => setFocused(null)}
        onClick={canScrollPrev ? scrollPrev : undefined}
        disabled={!canScrollPrev && focused !== "prev"}
        aria-disabled={!canScrollPrev}
        aria-controls={listId}
        aria-label={label ? `Précédent — ${label}` : "Précédent"}
      >
        <ChevronLeft size={22} aria-hidden />
      </button>
      <button
        type="button"
        className={cn(button, "right-1")}
        onFocus={() => setFocused("next")}
        onBlur={() => setFocused(null)}
        onClick={canScrollNext ? scrollNext : undefined}
        disabled={!canScrollNext && focused !== "next"}
        aria-disabled={!canScrollNext}
        aria-controls={listId}
        aria-label={label ? `Suivant — ${label}` : "Suivant"}
      >
        <ChevronRight size={22} aria-hidden />
      </button>
    </>
  );
}
