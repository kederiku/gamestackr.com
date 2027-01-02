import type { components } from "@gamestackr/api-types";
import { type MotionValue, motion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { useCallback, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/cn";

interface HeroCarouselControlsProps {
  slides: components["schemas"]["Game"][];
  index: number;
  progress?: MotionValue<number>;
  onSelectIndex: (i: number) => void;
  manuallyPaused: boolean;
  onToggleManualPause: () => void;
  panelId: string;
}

export function HeroCarouselControls({
  slides,
  index,
  progress,
  onSelectIndex,
  manuallyPaused,
  onToggleManualPause,
  panelId,
}: HeroCarouselControlsProps) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  // Le retrait du bouton ne déclenche pas toujours blur. Relever le focus
  // avant le retrait, puis retrouver l’onglet actif une fois ses refs à jour.
  const restoreFocus = useRef(false);
  const pauseRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    return () => {
      restoreFocus.current = button.ownerDocument.activeElement === button;
    };
  }, []);
  useLayoutEffect(() => {
    if (!progress && restoreFocus.current) tabs.current[index]?.focus({ preventScroll: true });
    restoreFocus.current = false;
  }, [index, progress]);

  if (slides.length <= 1) return null;

  return (
    <div className="relative z-10 order-last flex items-center justify-between gap-2 px-4 pb-2 sm:px-7 md:absolute md:inset-x-9 md:bottom-5 md:justify-start md:p-0 lg:inset-x-12">
      <div className="order-last size-11 shrink-0">
        {progress && (
          <button
            ref={pauseRef}
            type="button"
            onClick={onToggleManualPause}
            aria-label={manuallyPaused ? "Reprendre le carrousel" : "Mettre en pause le carrousel"}
            className="pressable grid size-full place-items-center rounded-full border border-text-dim bg-overlay-strong text-text hover:border-accent hover:text-accent"
          >
            {manuallyPaused ? (
              <Play size={16} fill="currentColor" aria-hidden />
            ) : (
              <Pause size={16} fill="currentColor" aria-hidden />
            )}
          </button>
        )}
      </div>
      <div
        role="tablist"
        aria-label="Sélectionner un jeu"
        className="flex min-w-0 flex-1 items-center md:flex-none"
      >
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
              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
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
            className="pressable group/tab flex h-11 min-w-0 max-w-20 flex-1 items-center rounded-button px-1 md:w-16 md:flex-none"
          >
            <span
              aria-hidden
              className={cn(
                "flex h-1.5 w-full overflow-hidden rounded-full transition-[background-color,scale] duration-(--duration-fast) ease-out",
                i !== index
                  ? "scale-x-85 bg-text-dim ring-1 ring-bg group-hover/tab:scale-x-100 group-hover/tab:bg-text"
                  : progress
                    ? "bg-overlay-strong ring-1 ring-accent"
                    : "bg-accent ring-1 ring-accent",
              )}
            >
              {i === index && progress && (
                <>
                  <span className="w-1.5 bg-accent" />
                  <motion.span
                    className="origin-left flex-1 bg-accent"
                    style={{ scaleX: progress }}
                  />
                </>
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
