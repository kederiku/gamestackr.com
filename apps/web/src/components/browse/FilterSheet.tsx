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

/**
 * Bottom-sheet plein écran pour les filtres — mobile / tablet (`lg:hidden`).
 *
 * WHY : sur viewport < lg, pas de place pour une sidebar permanente. Sheet
 *   90vh slide-up qui contient le même contenu que la sidebar desktop
 *   (réutilise `<FilterSidebar>` à l'intérieur) — seul le chrome diffère.
 *   100% live : pas de bouton Appliquer / Réinitialiser, fermer = no-op.
 * STRUCTURE :
 *   - Le contenu vit dans `<FilterSheetContent>`, monté/démonté avec `open` :
 *     ce mount/unmount pilote les hooks a11y (focus-trap + scroll-lock).
 *   - Backdrop opaque (button aria-hidden, tabIndex=-1) → click ferme
 *   - Dialog 90vh slide-up depuis le bas, header avec bouton close
 *   - Escape ferme + focus-trap + restauration du focus (via `useFocusTrap`)
 * DEPS :
 *   - Props : `filters` (ReturnType useBrowseFilters), `open`, `onClose`
 *   - Sous-composant : `FilterSidebar` (contenu identique au desktop)
 *   - `useFocusTrap` + `useScrollLock` (lib)
 */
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
    <div className="fixed inset-0 z-40 lg:hidden">
      {/* Backdrop : click → close. Aria-hidden car ce n'est pas un contenu.
       *  Hors du conteneur du dialog → jamais atteint par le focus-trap. */}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      {/* Sheet body : 90% viewport height, slide-up depuis le bas. */}
      <div
        ref={dialogRef}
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
