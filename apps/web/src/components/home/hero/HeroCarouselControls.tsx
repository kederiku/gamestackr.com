import type { components } from "@gamestackr/api-types";
import { Pause, Play } from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/cn";

interface HeroCarouselControlsProps {
  slides: components["schemas"]["Game"][];
  index: number;
  onSelectIndex: (i: number) => void;
  manuallyPaused: boolean;
  onToggleManualPause: () => void;
  panelId: string;
}

export function HeroCarouselControls({
  slides,
  index,
  onSelectIndex,
  manuallyPaused,
  onToggleManualPause,
  panelId,
}: HeroCarouselControlsProps) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  if (slides.length <= 1) return null;

  return (
    <div className="relative flex items-center justify-between gap-2 px-4 pb-2 sm:px-7 md:absolute md:inset-x-9 md:bottom-5 md:justify-start md:p-0 lg:inset-x-12">
      <div role="tablist" aria-label="Sélectionner un jeu" className="flex items-center">
        {slides.map((slide, i) => (
          <button
            key={slide.slug ?? slide.id}
            type="button"
            role="tab"
            ref={(button) => {
              tabs.current[i] = button;
            }}
            id={`${panelId}-tab-${i}`}
            aria-controls={panelId}
            aria-selected={i === index}
            tabIndex={i === index ? 0 : -1}
            aria-label={`Jeu ${i + 1} sur ${slides.length} : ${slide.name}`}
            onClick={() => onSelectIndex(i)}
            onKeyDown={(event) => {
              const targets: Record<string, number> = {
                ArrowRight: (i + 1) % slides.length,
                ArrowLeft: (i + slides.length - 1) % slides.length,
                Home: 0,
                End: slides.length - 1,
              };
              const next = targets[event.key];
              if (typeof next !== "number") return;
              event.preventDefault();
              onSelectIndex(next);
              tabs.current[next]?.focus();
            }}
            className="group/tab grid h-11 w-8 place-items-center rounded sm:w-10"
          >
            <span
              aria-hidden
              className={cn(
                "h-1 w-[80%] rounded-full transition-colors",
                i === index ? "bg-accent" : "bg-white/35 group-hover/tab:bg-white/75",
              )}
            />
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onToggleManualPause}
        aria-label={manuallyPaused ? "Reprendre le carousel" : "Mettre en pause le carousel"}
        className="grid size-11 place-items-center rounded-full text-text transition-colors hover:bg-white/15 motion-reduce:hidden"
      >
        {manuallyPaused ? (
          <Play size={16} fill="currentColor" aria-hidden />
        ) : (
          <Pause size={16} fill="currentColor" aria-hidden />
        )}
      </button>
    </div>
  );
}
