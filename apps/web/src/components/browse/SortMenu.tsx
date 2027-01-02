import {
  ArrowDownAZ,
  ArrowDownNarrowWide,
  ArrowDownZA,
  ArrowUpNarrowWide,
  Check,
  ChevronDown,
  Clock,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { Ordering } from "@/lib/useBrowseFilters";
import { useDismissable } from "@/lib/useDismissable";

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

export function SortMenu({ ordering, onChange }: SortMenuProps) {
  const [open, setOpen] = useState(false);
  // Index surligné pour la navigation clavier (WAI-ARIA Listbox). -1 = aucun.
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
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

  // aria-activedescendant ne déclenche pas le défilement natif au clavier.
  useEffect(() => {
    if (highlightedIdx < 0) return;
    listboxRef.current?.children.item(highlightedIdx)?.scrollIntoView?.({ block: "nearest" });
  }, [highlightedIdx]);

  // Clic en dehors + Escape (filet quand le focus n'est pas dans le listbox —
  // Escape DANS le listbox est déjà géré par onListboxKeyDown, idempotent).
  useDismissable(containerRef, open, () => setOpen(false), { closeOnFocusOutside: true });

  const select = (value: Ordering) => {
    triggerRef.current?.focus();
    onChange(value);
    setOpen(false);
  };

  // Navigation clavier WAI-ARIA Listbox : ↑↓ déplacent le highlight, Home/End
  // sautent aux extrémités, Enter/Space sélectionnent, Escape ferme. Le focus
  // clavier reste sur le conteneur listbox (les options sont tabIndex=-1) et
  // l'option active est exposée via aria-activedescendant.
  const onListboxKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape" || (e.key === "Tab" && e.shiftKey)) {
      triggerRef.current?.focus();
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
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey)
            return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        ref={triggerRef}
        aria-controls={open ? listboxId : undefined}
        aria-label={`Trier par ${current.label}`}
        title="Trier par"
        aria-haspopup="listbox"
        aria-expanded={open}
        className="action-secondary px-3"
      >
        <Icon size={18} aria-hidden="true" />
        <span className="hidden min-[420px]:inline">{current.label}</span>
        <ChevronDown className="disclosure-icon" size={16} aria-hidden="true" />
      </button>
      {open ? (
        // Pattern WAI-ARIA Listbox : le conteneur reçoit le focus clavier et
        // gère ↑↓/Home/End ; les options sont tabIndex=-1, l'option active est
        // exposée via aria-activedescendant.
        <div
          id={listboxId}
          ref={listboxRef}
          role="listbox"
          aria-label="Trier par"
          tabIndex={-1}
          aria-activedescendant={
            highlightedIdx >= 0 ? `${listboxId}-option-${highlightedIdx}` : undefined
          }
          onKeyDown={onListboxKeyDown}
          className="popover-in absolute right-0 z-10 mt-2 max-h-[45dvh] min-w-52 overflow-y-auto overscroll-contain rounded-card border border-bg-divider bg-bg-elevated shadow-popover"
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
                onMouseMove={() => setHighlightedIdx(i)}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                  highlighted && "bg-bg-chip outline-2 outline-accent -outline-offset-2",
                  selected ? "text-accent" : "text-text-muted",
                )}
              >
                <OptIcon size={14} strokeWidth={2} aria-hidden="true" />
                <span className="flex-1">{opt.label}</span>
                {selected ? (
                  <Check size={14} strokeWidth={2.5} className="text-accent" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
