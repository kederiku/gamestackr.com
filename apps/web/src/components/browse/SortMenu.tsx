import {
  ArrowDownAZ,
  ArrowDownNarrowWide,
  ArrowDownZA,
  ArrowUpNarrowWide,
  Check,
  Clock,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { Ordering } from "@/lib/useBrowseFilters";

interface SortMenuProps {
  ordering: Ordering;
  onChange: (ordering: Ordering) => void;
}

interface Option {
  value: Ordering;
  label: string;
  icon: typeof Clock;
}

const OPTIONS = [
  { value: "-created_at", label: "Récents", icon: Clock },
  { value: "name", label: "A → Z", icon: ArrowDownAZ },
  { value: "-name", label: "Z → A", icon: ArrowDownZA },
  { value: "-first_release_year", label: "Année (récent)", icon: ArrowDownNarrowWide },
  { value: "first_release_year", label: "Année (ancien)", icon: ArrowUpNarrowWide },
] as const satisfies readonly Option[];

const DEFAULT_OPTION = OPTIONS[0];

/**
 * Dropdown menu de tri — 5 options (Récents, A→Z, Z→A, Année récent/ancien).
 *
 * WHY : alternative compacte au segmented control. Un segmented avec 5
 *   options prendrait toute la largeur de la sticky bar browse, en
 *   compétition avec les autres contrôles (Filtres mobile, ViewModeToggle,
 *   SurpriseMeButton). Le dropdown reste à largeur constante (~120px) et
 *   ouvre un popover de 12rem sur demande. Pattern listbox a11y complet :
 *   `aria-haspopup="listbox"`, `aria-expanded`, `role="option"`,
 *   `aria-selected`, icône Check sur l'option active (signal visuel +
 *   sémantique).
 * STRUCTURE :
 *   - Bouton trigger : icône du tri actuel + label ("Récents", "A → Z", etc.)
 *   - Popover absolu (pas de portail — assez petit, pas clippé par les
 *     parents avec overflow-hidden)
 *   - Liste de 5 options avec icône + label + Check sur l'active
 *   - 5 mappings UI → backend ordering :
 *     - "Récents" → `-created_at` (default)
 *     - "A → Z" → `name`
 *     - "Z → A" → `-name`
 *     - "Année (récent)" → `-first_release_year`
 *     - "Année (ancien)" → `first_release_year`
 *   - Listeners : click outside / Escape ferment, sélection ferme + push
 * USAGE : `<SortMenu ordering={filters.applied.ordering} onChange={filters.setOrdering} />`.
 * DEPS : type `Ordering` (lib/useBrowseFilters), `cn`, icônes Lucide.
 */
export function SortMenu({ ordering, onChange }: SortMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.value === ordering) ?? DEFAULT_OPTION;
  const Icon = current.icon;

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-pill bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
      >
        <Icon size={14} strokeWidth={2} aria-hidden="true" />
        {current.label}
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label="Trier par"
          className="absolute right-0 z-10 mt-1 min-w-[12rem] overflow-hidden rounded-md bg-bg-elevated/75 shadow-popover ring-1 ring-bg-divider backdrop-blur-xl"
        >
          {OPTIONS.map((opt) => {
            const OptIcon = opt.icon;
            const selected = opt.value === ordering;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-bg-chip",
                  selected ? "text-text" : "text-text-muted",
                )}
              >
                <OptIcon size={14} strokeWidth={2} aria-hidden="true" />
                <span className="flex-1">{opt.label}</span>
                {selected ? (
                  <Check
                    size={14}
                    strokeWidth={2.5}
                    className="text-accent-to"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
