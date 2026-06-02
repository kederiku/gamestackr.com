import type { components } from "@gamestackr/api-types";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";

type GameList = components["schemas"]["Game"];

interface HeroCarouselControlsProps {
  slides: GameList[];
  index: number;
  onSelectIndex: (i: number) => void;
  isPaused: boolean;
  manuallyPaused: boolean;
  onToggleManualPause: () => void;
  reduceMotion: boolean;
}

/**
 * Dots de pagination + bouton pause/play du hero. WCAG 2.2.2 : tout contenu
 * auto-rotatif > 5s doit fournir un contrôle de mise en pause. Extrait de
 * `HomeHero` (bloc UI autonome).
 */
export function HeroCarouselControls({
  slides,
  index,
  onSelectIndex,
  isPaused,
  manuallyPaused,
  onToggleManualPause,
  reduceMotion,
}: HeroCarouselControlsProps) {
  if (slides.length <= 1) return null;

  return (
    <div className="absolute right-6 bottom-8 z-20 flex items-center gap-2 sm:right-8">
      <div className="flex items-center gap-2" role="tablist" aria-label="Sélectionner un jeu">
        {slides.map((slide, i) => {
          const isActive = i === index;
          return (
            <button
              key={slide.slug ?? slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Jeu ${i + 1} sur ${slides.length} : ${slide.name}`}
              onClick={() => onSelectIndex(i)}
              className={cn(
                "relative h-[3px] overflow-hidden rounded-[2px] transition-all",
                isActive ? "w-9 bg-white/25" : "w-9 bg-white/20 hover:bg-white/30",
              )}
            >
              {/* Barre de progression dans le dot actif : remplit le rectangle
               *  en SLIDE_INTERVAL_MS. Le `key` change avec l'index → remount →
               *  animation redémarre. En pause / reduced-motion : freeze. */}
              {isActive && !reduceMotion ? (
                <span
                  key={`progress-${index}-${manuallyPaused}`}
                  aria-hidden="true"
                  className="absolute inset-0 origin-left bg-white"
                  style={{
                    animation: "hero-progress 7s linear forwards",
                    animationPlayState: isPaused ? "paused" : "running",
                  }}
                />
              ) : isActive ? (
                <span aria-hidden="true" className="absolute inset-0 bg-white" />
              ) : null}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onToggleManualPause}
        aria-label={manuallyPaused ? "Reprendre le carousel" : "Mettre en pause le carousel"}
        className="ml-1.5 flex size-7 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20"
      >
        {manuallyPaused ? (
          <Play size={11} strokeWidth={0} fill="currentColor" aria-hidden="true" />
        ) : (
          <Pause size={11} strokeWidth={2.5} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
