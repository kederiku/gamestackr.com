import { LoaderCircle, MoreVertical, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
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
  placement?: "corner" | "center";
  busy?: boolean;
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

/** Menu non modal de la reprise et de l’historique, superposé au lien de l’épisode. */
export function WatchActionsMenu({
  triggerLabel,
  menuLabel,
  triggerClassName,
  triggerIdleClassName,
  placement = "corner",
  busy = false,
  iconStrokeWidth = 2,
  onReset,
  onRemove,
  resetLabel = "Recommencer du début",
  removeLabel,
}: WatchActionsMenuProps) {
  const [active, setActive] = useState<number | null>(null);
  const menuOpen = active !== null;
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useDismissable(menuRef, menuOpen, () => setActive(null), {
    returnFocus: "escape",
    closeOnFocusOutside: true,
  });

  // Le hook de fermeture a mémorisé le déclencheur avant le transfert du focus.
  useEffect(() => {
    if (active !== null) {
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[active]?.focus();
    }
  }, [active]);

  const actions = [
    { label: resetLabel, Icon: RotateCcw, onSelect: onReset },
    { label: removeLabel, Icon: Trash2, onSelect: onRemove },
  ];
  const last = actions.length - 1;
  const open = (index: number) => {
    if (busy) return;
    // Safari ne donne pas systématiquement le focus au bouton après un clic.
    triggerRef.current?.focus();
    setActive(index);
  };

  return (
    <div
      ref={menuRef}
      className={cn(
        "absolute",
        // Une autre ligne peut avoir une commande à la même hauteur que le menu.
        menuOpen ? "z-20" : "z-10",
        placement === "center" ? "right-0 top-1/2 -translate-y-1/2" : "top-2 right-2",
      )}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (menuOpen) setActive(null);
          else open(0);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          open(event.key === "ArrowUp" ? last : 0);
        }}
        tabIndex={menuOpen ? -1 : 0}
        aria-label={triggerLabel}
        aria-busy={busy}
        aria-disabled={busy}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-controls={menuOpen ? menuId : undefined}
        className={cn(
          triggerClassName,
          menuOpen ? "opacity-100" : triggerIdleClassName,
          "min-h-11 min-w-11 aria-busy:cursor-wait pointer-coarse:opacity-100 focus-visible:opacity-100",
        )}
      >
        {busy ? (
          <LoaderCircle size={18} className="animate-spin" aria-hidden />
        ) : (
          <MoreVertical size={18} strokeWidth={iconStrokeWidth} aria-hidden />
        )}
      </button>
      {menuOpen ? (
        <div
          id={menuId}
          role="menu"
          aria-label={menuLabel}
          className="popover-in absolute top-full right-0 mt-1 w-[min(15rem,80vw)] rounded-card border border-bg-divider bg-bg-elevated p-1 shadow-popover"
        >
          {actions.map(({ label, Icon, onSelect }, index) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              tabIndex={index === active ? 0 : -1}
              onKeyDown={(event) => {
                if (event.key === "Home") setActive(0);
                else if (event.key === "End") setActive(last);
                else if (event.key === "ArrowDown") setActive(index === last ? 0 : index + 1);
                else if (event.key === "ArrowUp") setActive(index === 0 ? last : index - 1);
                // Tab suit l’ordre natif et useDismissable ferme à la sortie du menu.
                else return;
                event.preventDefault();
              }}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setActive(null);
                triggerRef.current?.focus();
                onSelect();
              }}
              className="flex min-h-11 w-full items-center gap-2 rounded-button px-3 py-2 text-left text-sm text-text-muted transition-colors hover:bg-bg-chip hover:text-text focus-visible:-outline-offset-2 focus-visible:bg-bg-chip focus-visible:text-accent"
            >
              <Icon size={16} aria-hidden="true" className="shrink-0" />
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
