import { X } from "lucide-react";
import { type RefObject, useId, useRef } from "react";
import { DialogSurface } from "@/components/DialogSurface";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { FilterSidebar } from "./FilterSidebar";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSheetProps {
  filters: FiltersHook;
  open: boolean;
  onClose: () => void;
  fallbackFocus?: RefObject<HTMLElement | null>;
  onViewResults?: () => void;
  resultCount?: string;
}

export function FilterSheet({
  filters,
  open,
  onClose,
  fallbackFocus,
  onViewResults,
  resultCount,
}: FilterSheetProps) {
  const titleId = useId();
  const resultsButton = useRef<HTMLButtonElement>(null);
  if (!open) return null;
  return (
    <DialogSurface
      titleId={titleId}
      onDismiss={onClose}
      fallbackFocus={fallbackFocus}
      variant="sheet"
    >
      <div className="flex shrink-0 items-center gap-3 border-bg-divider border-b px-4 py-3">
        <h2 id={titleId} className="h-display-lg">
          Filtres
        </h2>
        <p role="status" aria-label="Jeux trouvés" className="text-meta mr-auto">
          {resultCount}
        </p>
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
          <button
            type="button"
            className="action-secondary px-3"
            onClick={(event) => {
              if (event.detail === 0) resultsButton.current?.focus();
              filters.clearAll();
            }}
          >
            Réinitialiser
          </button>
        ) : null}
        <button
          ref={resultsButton}
          type="button"
          onClick={onViewResults ?? onClose}
          className="action-primary flex-1 px-2"
        >
          Voir les jeux
        </button>
      </div>
    </DialogSurface>
  );
}
