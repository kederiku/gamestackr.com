import { type CSSProperties, useEffect, useState } from "react";
import { api } from "@/api/queries";
import { cn } from "@/lib/cn";
import { FilterSection } from "../FilterSection";

interface YearRangeSectionProps {
  /** Borne basse appliquée (peut être undefined = pas de min). */
  yearMin: number | undefined;
  /** Borne haute appliquée. */
  yearMax: number | undefined;
  onChange: (range: { min?: number; max?: number }) => void;
}

/**
 * Section filtre plage d'années — slider double-poignée zero-dep.
 *
 * WHY : pas de lib externe pour rester léger. 2 `<input type="range">`
 *   superposés + pointer-events sélectifs + track custom CSS pour le visuel
 *   de la sélection. Bornes dynamiques depuis `/v1/games/year-range/`.
 * STRUCTURE :
 *   - `<FilterSection>` titre + subtitle "[2015 — 2024]" ou "Toutes les années"
 *   - `YearRangeSlider` (composant interne) : 2 inputs natifs + track custom
 *   - Validation au relâchement du pointeur, de la touche ou à la perte de focus
 *     pour éviter de re-fetch à chaque mouvement de poignée
 * DEPS : `api.useGameYearRange()` (bornes dynamiques), `FilterSection`.
 */
export function YearRangeSection({ yearMin, yearMax, onChange }: YearRangeSectionProps) {
  const { data: bounds } = api.useGameYearRange();

  // Tant que les bornes ne sont pas chargées (ou si le catalogue n'a pas
  // d'année) on cache la section : un slider sans bornes n'a aucun sens.
  if (!bounds || bounds.min == null || bounds.max == null || bounds.min === bounds.max) {
    return null;
  }
  const min = bounds.min;
  const max = bounds.max;

  const isActive = yearMin !== undefined || yearMax !== undefined;
  const subtitle = isActive ? `${yearMin ?? min} — ${yearMax ?? max}` : "Toutes les années";

  return (
    <FilterSection title="Année" defaultOpen={isActive}>
      <YearRangeSlider
        min={min}
        max={max}
        valueMin={yearMin ?? min}
        valueMax={yearMax ?? max}
        onChange={(nextMin, nextMax) => {
          // Si la plage couvre tout, on émet `undefined` plutôt que les bornes
          // — l'URL reste propre (pas de ?year_min=1985&year_max=2026 inutile).
          onChange({
            min: nextMin === min ? undefined : nextMin,
            max: nextMax === max ? undefined : nextMax,
          });
        }}
      />
      <p className="mt-3 text-text-muted text-xs">{subtitle}</p>
    </FilterSection>
  );
}

interface YearRangeSliderProps {
  min: number;
  max: number;
  valueMin: number;
  valueMax: number;
  onChange: (min: number, max: number) => void;
}

const sliderClass = cn(
  "pointer-events-none absolute top-0 h-10 appearance-none focus-visible:z-10 bg-transparent",
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-accent [&::-webkit-slider-thumb]:bg-bg [&::-webkit-slider-thumb]:shadow-card",
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-accent [&::-moz-range-thumb]:bg-bg",
  "[&:focus-visible::-webkit-slider-thumb]:bg-accent [&:focus-visible::-moz-range-thumb]:bg-accent",
);

function YearRangeSlider({ min, max, valueMin, valueMax, onChange }: YearRangeSliderProps) {
  const [localMin, setLocalMin] = useState(valueMin);
  const [localMax, setLocalMax] = useState(valueMax);

  // Sync depuis props quand le parent change (apply, removeOne, etc.).
  useEffect(() => {
    setLocalMin(valueMin);
    setLocalMax(valueMax);
  }, [valueMin, valueMax]);

  const span = max - min;
  const position = (year: number) => Math.min(100, Math.max(0, ((year - min) / span) * 100));
  const startPct = position(localMin);
  const endPct = position(localMax);

  const commit = () => {
    if (localMin !== valueMin || localMax !== valueMax) {
      onChange(localMin, localMax);
    }
  };

  return (
    <div className="px-2">
      {/* Track + range coloré. Le `[&::-webkit-slider-thumb]` cible le thumb
       *  natif en CSS (cross-browser : Chrome/Safari/Firefox via les
       *  pseudo-éléments standards). */}
      <div
        className="relative mx-3 h-10"
        style={
          {
            "--range-left": `${startPct}%`,
            "--range-right": `${100 - endPct}%`,
          } as CSSProperties
        }
      >
        <div className="absolute top-1/2 right-0 left-0 h-1 -translate-y-1/2 rounded-pill bg-text-faint" />
        <div className="absolute top-1/2 right-(--range-right) left-(--range-left) h-1 -translate-y-1/2 rounded-pill bg-accent" />
        {/* Chaque input couvre seulement les années autorisées, plus la
            largeur de la poignée (1,5 rem) pour aligner les deux échelles. */}
        <input
          type="range"
          aria-label="Année minimum"
          min={min}
          max={localMax}
          value={localMin}
          onChange={(e) => setLocalMin(e.currentTarget.valueAsNumber)}
          onMouseUp={commit}
          onTouchEnd={commit}
          onKeyUp={commit}
          onBlur={commit}
          className={cn(
            sliderClass,
            "-left-3 w-[calc(100%-var(--range-right)+1.5rem)]",
            localMin === max && "z-10",
          )}
        />
        <input
          type="range"
          aria-label="Année maximum"
          min={localMin}
          max={max}
          value={localMax}
          onChange={(e) => setLocalMax(e.currentTarget.valueAsNumber)}
          onMouseUp={commit}
          onTouchEnd={commit}
          onKeyUp={commit}
          onBlur={commit}
          className={cn(sliderClass, "-right-3 w-[calc(100%-var(--range-left)+1.5rem)]")}
        />
      </div>
      <div className="mt-2 flex justify-between text-text-dim text-xs tabular-nums">
        <span>{min}</span>
        <span className="font-medium text-text-muted">
          {localMin} — {localMax}
        </span>
        <span>{max}</span>
      </div>
    </div>
  );
}
