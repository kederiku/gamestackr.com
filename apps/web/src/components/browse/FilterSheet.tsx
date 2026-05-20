import { X } from "lucide-react";
import { useEffect } from "react";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { FilterSidebar } from "./FilterSidebar";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSheetProps {
  filters: FiltersHook;
  open: boolean;
  onClose: () => void;
}

/**
 * Bottom-sheet plein écran pour les filtres — mobile / tablet (`lg:hidden`).
 *
 * WHY : sur viewport < lg, pas de place pour une sidebar permanente. Sheet
 *   90vh slide-up qui contient le même contenu que la sidebar desktop
 *   (réutilise `<FilterSidebar>` à l'intérieur) — seul le chrome diffère.
 *   100% live : pas de bouton Appliquer / Réinitialiser, fermer = no-op.
 * STRUCTURE :
 *   - Backdrop opaque (button aria-hidden, tabIndex=-1) → click ferme
 *   - Dialog 90vh slide-up depuis le bas, header avec bouton close
 *   - Escape ferme. Scroll lock du body pendant l'ouverture.
 * DEPS :
 *   - Props : `filters` (ReturnType useBrowseFilters), `open`, `onClose`
 *   - Sous-composant : `FilterSidebar` (contenu identique au desktop)
 */
export function FilterSheet({ filters, open, onClose }: FilterSheetProps) {
  // Esc ferme. AddEventListener uniquement quand ouvert.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Lock scroll du <body> pendant l'ouverture pour éviter le double-scroll
  // (utilisateur swipe le sheet, le body suit derrière).
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      {/* Backdrop : click → close. Aria-hidden car ce n'est pas un contenu. */}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      {/* Sheet body : 90% viewport height, slide-up depuis le bas. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filtres"
        className="absolute inset-x-0 bottom-0 flex h-[90vh] flex-col rounded-t-modal bg-bg shadow-popover"
      >
        <div className="flex shrink-0 items-center justify-between border-bg-divider/40 border-b px-4 py-3">
          <h2 className="font-semibold text-base text-text">Filtres</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les filtres"
            className="rounded-pill p-2 text-text-muted transition-colors hover:bg-bg-chip"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1">
          <FilterSidebar filters={filters} />
        </div>
      </div>
    </div>
  );
}
