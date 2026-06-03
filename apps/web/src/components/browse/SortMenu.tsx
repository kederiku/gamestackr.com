import {
  ArrowDownAZ,
  ArrowDownNarrowWide,
  ArrowDownZA,
  ArrowUpNarrowWide,
  Check,
  Clock,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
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
  // Index surligné pour la navigation clavier (WAI-ARIA Listbox). -1 = aucun.
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const current = OPTIONS.find((o) => o.value === ordering) ?? DEFAULT_OPTION;
  const Icon = current.icon;

  // À l'ouverture : surligne l'option active (ou la 1re) et donne le focus au
  // listbox pour capter les flèches. Réinitialise à -1 à la fermeture.
  useEffect(() => {
    if (!open) {
      setHighlightedIdx(-1);
      return;
    }
    const activeIdx = OPTIONS.findIndex((o) => o.value === ordering);
    setHighlightedIdx(activeIdx >= 0 ? activeIdx : 0);
    listboxRef.current?.focus();
  }, [open, ordering]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const select = (value: Ordering) => {
    onChange(value);
    setOpen(false);
  };

  // Navigation clavier WAI-ARIA Listbox : ↑↓ déplacent le highlight, Home/End
  // sautent aux extrémités, Enter/Space sélectionnent, Escape ferme. Le focus
  // clavier reste sur le conteneur listbox (les options sont tabIndex=-1) et
  // l'option active est exposée via aria-activedescendant.
  const onListboxKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((i) => Math.min(i + 1, OPTIONS.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      setHighlightedIdx(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      setHighlightedIdx(OPTIONS.length - 1);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opt = OPTIONS[highlightedIdx];
      if (opt) select(opt.value);
    }
  };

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
        // Pattern WAI-ARIA Listbox : le conteneur reçoit le focus clavier et
        // gère ↑↓/Home/End ; les options sont tabIndex=-1, l'option active est
        // exposée via aria-activedescendant.
        <div
          ref={listboxRef}
          role="listbox"
          aria-label="Trier par"
          tabIndex={-1}
          aria-activedescendant={
            highlightedIdx >= 0 ? `${listboxId}-option-${highlightedIdx}` : undefined
          }
          onKeyDown={onListboxKeyDown}
          className="absolute right-0 z-10 mt-1 min-w-[12rem] overflow-hidden rounded-md bg-bg-elevated/75 shadow-popover outline-none ring-1 ring-bg-divider backdrop-blur-xl"
        >
          {OPTIONS.map((opt, i) => {
            const OptIcon = opt.icon;
            const selected = opt.value === ordering;
            const highlighted = i === highlightedIdx;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                id={`${listboxId}-option-${i}`}
                aria-selected={selected}
                tabIndex={-1}
                onClick={() => select(opt.value)}
                onMouseEnter={() => setHighlightedIdx(i)}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                  highlighted && "bg-bg-chip",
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
