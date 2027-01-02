import { type ReactNode, useId } from "react";
import { type UseEmblaRowOptions, useEmblaRow } from "@/lib/useEmblaRow";
import { CarouselArrows } from "./CarouselArrows";
import { SkeletonCard } from "./Skeleton";

export const POSTER_SLIDE_CLASS =
  "min-w-0 shrink-0 grow-0 basis-[132px] sm:basis-[164px] xl:basis-[184px]";

/** Huit jaquettes couvrent la largeur maximale de la rangée. */
export function carouselImageProps(index: number) {
  return {
    deferImage: index >= 8,
    sizes: "(min-width: 1280px) 184px, (min-width: 640px) 164px, 132px",
  };
}

export function CarouselSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 overflow-hidden px-4 py-3 sm:gap-4 sm:px-6 lg:px-8">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <SkeletonCard key={i} className={POSTER_SLIDE_CLASS} />
      ))}
    </div>
  );
}

interface CarouselTrackProps extends UseEmblaRowOptions {
  label?: string;
  children: ReactNode;
}

/** Les commandes précèdent la liste pour que Tab rejoigne la page choisie. */
export function CarouselTrack({ label, children, ...options }: CarouselTrackProps) {
  const listId = useId();
  const { emblaRef, onKeyDown, ...arrows } = useEmblaRow(options);
  return (
    <div className="relative min-w-0 flex-1">
      <CarouselArrows {...arrows} listId={listId} label={label} />
      <div
        ref={emblaRef}
        className="relative overflow-hidden px-4 py-3 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)] focus-within:[mask-image:none] has-[[role=menu]]:z-20 sm:px-6 lg:px-8"
      >
        <ul id={listId} aria-label={label} className="flex gap-3 sm:gap-4" onKeyDown={onKeyDown}>
          {children}
        </ul>
      </div>
    </div>
  );
}
