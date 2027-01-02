import { type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";
import { type UseEmblaRowOptions, useEmblaRow } from "@/lib/useEmblaRow";
import { CarouselArrows } from "./CarouselArrows";

interface CarouselTrackProps extends UseEmblaRowOptions {
  label?: string;
  children: ReactNode;
  inset?: boolean;
}

/** Les commandes précèdent la liste pour que Tab rejoigne la page choisie. */
export function CarouselTrack({ label, children, inset, ...options }: CarouselTrackProps) {
  const listId = useId();
  const { emblaRef, onKeyDown, ...arrows } = useEmblaRow(options);
  return (
    <div className="relative min-w-0 flex-1">
      <CarouselArrows {...arrows} listId={listId} label={label} />
      <div
        ref={emblaRef}
        className={cn(
          "relative overflow-hidden py-3 [mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-16px),transparent_100%)] focus-within:[mask-image:none] has-[[role=menu]]:z-20",
          inset ? "-mx-2 px-2" : "px-4 sm:px-6 lg:px-8",
        )}
      >
        <ul id={listId} aria-label={label} className="flex gap-3 sm:gap-4" onKeyDown={onKeyDown}>
          {children}
        </ul>
      </div>
    </div>
  );
}
