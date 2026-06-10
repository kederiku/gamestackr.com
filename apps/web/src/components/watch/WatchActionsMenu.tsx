import { MoreVertical, RotateCcw, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useDismissable } from "@/lib/useDismissable";

interface WatchActionsMenuProps {
  /** aria-label du bouton kebab (ex. « Actions pour <titre> »). */
  triggerLabel: string;
  /** aria-label du dropdown `role="menu"` (ex. « Actions pour <titre> »). */
  menuLabel: string;
  /**
   * Skin du bouton kebab (forme + couleurs). La visibilité open/idle est
   * gérée en interne : `opacity-100` quand le menu est ouvert, sinon
   * `triggerIdleClassName`.
   */
  triggerClassName: string;
  /** Classes appliquées menu fermé (ex. `"opacity-0 group-hover/row:opacity-100"`). */
  triggerIdleClassName: string;
  /** strokeWidth de l'icône kebab — varie selon le contraste du fond hôte. */
  iconStrokeWidth?: number;
  /** « Recommencer du début » — remet la progression à zéro. */
  onReset: () => void;
  /** Retire la session de la liste / de l'historique. */
  onRemove: () => void;
  resetLabel?: string;
  /** Libellé de l'action remove (« Retirer de la liste » / « … de l'historique »). */
  removeLabel: string;
}

/**
 * Menu kebab des cards de visionnage — bouton ⋮ + dropdown reset/remove.
 *
 * WHY : dupliqué verbatim (DOM, classNames, listeners) entre `ContinueCard`
 *   (home) et `HistoryRow` (/profile/history). Factorisé avec le skin du
 *   trigger en props (fond noir translucide sur thumbnail vs chip elevated
 *   sur card) — le dropdown, lui, est identique partout.
 * STRUCTURE :
 *   - Wrapper `absolute top-2 right-2` (posé par la card hôte en `relative`)
 *   - Trigger kebab : `aria-expanded` + `aria-haspopup="menu"`
 *   - Dropdown `role="menu"` : « Recommencer du début » + remove
 *   - Fermeture : clic en dehors + Escape via `useDismissable`
 * NB : la card hôte est (ou contient) un `<Link>` — tous les handlers font
 *   `preventDefault` + `stopPropagation` pour ne jamais déclencher la nav.
 * DEPS : `useDismissable` (lib), `cn`, icônes Lucide.
 */
export function WatchActionsMenu({
  triggerLabel,
  menuLabel,
  triggerClassName,
  triggerIdleClassName,
  iconStrokeWidth = 2,
  onReset,
  onRemove,
  resetLabel = "Recommencer du début",
  removeLabel,
}: WatchActionsMenuProps) {
  // État local à chaque card : on peut en ouvrir un sans fermer un autre.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  useDismissable(menuRef, menuOpen, () => setMenuOpen(false));

  /** Bloque la nav du `<Link>` hôte + la propagation, puis exécute `cb`. */
  const stopAndDo = (cb: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    cb();
  };

  return (
    <div ref={menuRef} className="absolute top-2 right-2">
      <button
        type="button"
        onClick={stopAndDo(() => setMenuOpen((v) => !v))}
        aria-label={triggerLabel}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className={cn(triggerClassName, menuOpen ? "opacity-100" : triggerIdleClassName)}
      >
        <MoreVertical size={14} strokeWidth={iconStrokeWidth} aria-hidden="true" />
      </button>
      {menuOpen ? (
        <div
          role="menu"
          aria-label={menuLabel}
          className="absolute top-full right-0 mt-1 min-w-[200px] overflow-hidden rounded-card border border-white/[0.08] bg-bg-elevated shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={stopAndDo(() => {
              setMenuOpen(false);
              onReset();
            })}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] text-text transition-colors hover:bg-white/[0.06]"
          >
            <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
            <span>{resetLabel}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={stopAndDo(() => {
              setMenuOpen(false);
              onRemove();
            })}
            className="flex w-full items-center gap-2 border-white/[0.04] border-t px-3 py-2.5 text-left text-[13px] text-text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
          >
            <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
            <span>{removeLabel}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
