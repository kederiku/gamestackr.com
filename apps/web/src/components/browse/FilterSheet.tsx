import { X } from "lucide-react";
import { useId } from "react";
import { DialogSurface } from "@/components/DialogSurface";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { FilterSidebar } from "./FilterSidebar";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSheetProps {
  filters: FiltersHook;
  open: boolean;
  onClose: () => void;
}

export function FilterSheet({ filters, open, onClose }: FilterSheetProps) {
  const titleId = useId();
  if (!open) return null;
  return (
    <DialogSurface titleId={titleId} onDismiss={onClose} variant="sheet">
      <div className="flex shrink-0 items-center justify-between border-bg-divider border-b px-4 py-3">
        <h2 id={titleId} className="h-display-lg">
          Filtres
        </h2>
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
    </DialogSurface>
  );
}
