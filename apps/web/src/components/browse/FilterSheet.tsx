import { X } from "lucide-react";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { useScrollLock } from "@/lib/useScrollLock";
import { FilterSidebar } from "./FilterSidebar";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSheetProps {
  filters: FiltersHook;
  open: boolean;
  onClose: () => void;
}

export function FilterSheet({ filters, open, onClose }: FilterSheetProps) {
  if (!open) return null;
  return <FilterSheetContent filters={filters} onClose={onClose} />;
}

interface FilterSheetContentProps {
  filters: FiltersHook;
  onClose: () => void;
}

/**
 * Contenu du sheet — monté uniquement quand ouvert. Le montage active le
 * focus-trap (focus initial sur le bouton fermer, piège Tab cyclique,
 * restauration du focus au déclencheur à la fermeture — WCAG 2.1.2 / 2.4.3) et
 * le verrou de scroll du body.
 */
function FilterSheetContent({ filters, onClose }: FilterSheetContentProps) {
  // Lock scroll du <body> pendant l'ouverture pour éviter le double-scroll
  // (utilisateur swipe le sheet, le body suit derrière).
  useScrollLock();
  const dialogRef = useFocusTrap<HTMLDivElement>({ onEscape: onClose });

  return (
    <div className="fixed inset-0 z-[60]">
      {/* Backdrop : click → close. Aria-hidden car ce n'est pas un contenu.
       *  Hors du conteneur du dialog → jamais atteint par le focus-trap. */}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-overlay-strong"
      />
      {/* Sheet body : 90% viewport height, slide-up depuis le bas. */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Filtres"
        className="absolute inset-x-0 bottom-0 mx-auto flex h-[90dvh] max-w-xl flex-col rounded-t-modal bg-bg-elevated pb-[env(safe-area-inset-bottom)] shadow-popover"
      >
        <div className="flex shrink-0 items-center justify-between border-bg-divider border-b px-4 py-3">
          <h2 className="h-display-lg">Filtres</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les filtres"
            className="action-icon"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <FilterSidebar filters={filters} />
        </div>
        <div className="flex items-center gap-3 border-bg-divider border-t p-4">
          {filters.hasActiveFilters ? (
            <button type="button" className="action-secondary px-3" onClick={filters.clearAll}>
              Réinitialiser
            </button>
          ) : null}
          <button type="button" onClick={onClose} className="action-primary flex-1 px-2">
            Voir les jeux
          </button>
        </div>
      </div>
    </div>
  );
}
