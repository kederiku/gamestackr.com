import { type RefObject, useEffect, useRef } from "react";

interface DismissableOptions {
  /** Ferme aussi sur la touche Escape (défaut `true`). */
  escape?: boolean;
  /**
   * Restaure le focus à l'élément actif au moment de l'ouverture quand le
   * surface se ferme (WCAG 2.4.3 Focus Order — défaut `false`).
   */
  returnFocus?: boolean | "escape";
  /** Ferme les menus non modaux quand Tab atteint le contenu suivant. */
  closeOnFocusOutside?: boolean;
}

/**
 * Ferme un surface léger (dropdown, popover, autocomplete) sur clic en dehors
 * et sur Escape — à brancher sur le CONTENEUR (trigger + popover inclus).
 *
 * WHY : factorise le pattern « click outside + Escape » réimplémenté à
 *   l'identique dans Header, SortMenu, GameFilterAutocomplete,
 *   ContinueWatching et HistoryRow — avec dérive a11y entre copies (certaines
 *   avaient oublié Escape). Une seule implémentation canonique = Escape
 *   garanti partout.
 * STRUCTURE :
 *   - no-op tant que `open` est `false` (aucun listener posé) ;
 *   - `mousedown` document : si la cible est hors de `ref`, appelle
 *     `onDismiss` (mousedown — pas click — pour fermer avant qu'un éventuel
 *     handler de la cible ne s'exécute, aligné sur les implémentations
 *     historiques) ;
 *   - `keydown` document : Escape → `onDismiss` (désactivable via
 *     `escape: false`) ;
 *   - option `returnFocus` : capture `document.activeElement` à l'ouverture
 *     et le re-focus à la fermeture (cas Header : retour au bouton avatar).
 * NB : pour une vraie modale (piège Tab + focus initial), utiliser
 *   `useFocusTrap` — ce hook ne gère QUE la fermeture.
 * USAGE :
 *   ```tsx
 *   const ref = useRef<HTMLDivElement | null>(null);
 *   useDismissable(ref, open, () => setOpen(false), { returnFocus: true });
 *   return <div ref={ref}>{trigger}{open ? popover : null}</div>;
 *   ```
 */
export function useDismissable(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onDismiss: () => void,
  options?: DismissableOptions,
): void {
  // Renommage local : Biome interdit de shadow le global `escape`.
  const {
    escape: closeOnEscape = true,
    returnFocus = false,
    closeOnFocusOutside = false,
  } = options ?? {};
  // Ref « live » : évite de re-poser les listeners (et de re-capturer le
  // focus précédent) quand onDismiss change d'identité à chaque render.
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const previousActive = returnFocus ? (document.activeElement as HTMLElement | null) : null;

    const onOutside = (e: MouseEvent | FocusEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onDismissRef.current();
      }
    };
    let escaped = false;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !e.isComposing) {
        e.preventDefault();
        escaped = true;
        onDismissRef.current();
      }
    };

    document.addEventListener("mousedown", onOutside);
    if (closeOnFocusOutside) document.addEventListener("focusin", onOutside);
    if (closeOnEscape) document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      if (closeOnFocusOutside) document.removeEventListener("focusin", onOutside);
      if (closeOnEscape) document.removeEventListener("keydown", onKeyDown);
      // Cleanup = le surface vient de se fermer (ou démonte) : on restaure le
      // focus là d'où il venait.
      if (returnFocus === true || escaped) previousActive?.focus();
    };
  }, [open, closeOnEscape, returnFocus, closeOnFocusOutside, ref]);
}
