import { type RefObject, useEffect, useRef } from "react";

/**
 * Sélecteur canonique des éléments focusables d'une modale. Exclut les éléments
 * désactivés et `tabindex="-1"`. Aligné sur l'ancienne implémentation inline de
 * `ConfirmDialog`. IMPORTANT : ne JAMAIS placer `aria-hidden` ni le backdrop
 * parmi les focusables — d'où l'usage de ce sélecteur sur le CONTENEUR du
 * dialog (le backdrop, externe et `aria-hidden`, n'en fait pas partie).
 */
const FOCUSABLE_SELECTOR =
  ':is(a[href], button, input, textarea, select, [tabindex]):not(:disabled):not([type="hidden"]):not([tabindex="-1"])';

interface FocusTrapOptions {
  /** Appelé sur la touche Escape (fermeture de la modale). */
  onEscape?: () => void;
  /** Élément à focuser au montage (sinon : 1er focusable du conteneur). */
  initialFocus?: RefObject<HTMLElement | null>;
}

/**
 * Piège a11y complet pour une modale — à poser sur le conteneur du dialog.
 *
 * WHY : factorise la mécanique a11y dupliquée (CoverLightbox, ConfirmDialog,
 *   GlobalSearch, FilterSheet) en une seule implémentation canonique. Couvre
 *   trois exigences WCAG : focus initial dans la modale, piège Tab cyclique
 *   (2.1.2 No Keyboard Trap inversé : on reste DANS la modale), restauration du
 *   focus au déclencheur à la fermeture (2.4.3 Focus Order).
 * STRUCTURE :
 *   - capture `document.activeElement` au montage, le restaure au démontage ;
 *   - place le focus initial (`initialFocus?.current` sinon 1er focusable) ;
 *   - intercepte Tab/Shift+Tab sur le conteneur pour cycler dans les focusables ;
 *   - appelle `onEscape` (si fourni) sur Escape.
 * USAGE :
 *   ```tsx
 *   const ref = useFocusTrap<HTMLDivElement>({ onEscape: onClose, initialFocus });
 *   return <div ref={ref} role="dialog" aria-modal="true">…</div>;
 *   ```
 * NB : le hook suppose un montage/démontage du dialog (pattern conditionnel
 *   `open ? <Dialog/> : null`). Le conteneur est attendu non-`null` pendant la
 *   durée de vie du hook.
 */
export function useFocusTrap<T extends HTMLElement>(
  options?: FocusTrapOptions,
): RefObject<T | null> {
  const { onEscape, initialFocus } = options ?? {};
  const containerRef = useRef<T>(null);
  // Refs « live » : évitent de recréer l'effet (et donc de re-capturer le focus
  // précédent / re-focuser) quand onEscape ou initialFocus changent d'identité.
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  const initialFocusRef = useRef(initialFocus);
  initialFocusRef.current = initialFocus;

  // Focus initial + restauration au démontage (capture/restore activeElement).
  useEffect(() => {
    if (typeof document === "undefined") return;
    const previousActive = document.activeElement as HTMLElement | null;
    // Les refs sont déjà attachées. Un délai reprendrait le focus après un
    // premier Tab ou un clic rapide dans la modale.
    const target =
      initialFocusRef.current?.current ??
      containerRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    target?.focus();
    return () => {
      previousActive?.focus();
    };
  }, []);

  // Piège clavier : Tab cyclique + Escape. Posé sur le conteneur via un
  // listener natif (capture les events bubblés depuis les enfants).
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onEscapeRef.current?.();
        return;
      }
      if (e.key !== "Tab") return;
      const focusables = node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      // Une étape peut commencer sur un titre (tabIndex=-1), hors du cycle Tab.
      const active = document.activeElement;
      if (!active?.matches(FOCUSABLE_SELECTOR) || active === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    node.addEventListener("keydown", onKeyDown);
    return () => node.removeEventListener("keydown", onKeyDown);
  }, []);

  return containerRef;
}
