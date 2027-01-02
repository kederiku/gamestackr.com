import { type RefObject, useEffect, useRef } from "react";

const dialogs: HTMLElement[] = [];

function canFocus(element: HTMLElement) {
  if (
    element.matches(':disabled, [type="hidden"]') ||
    element.closest("[hidden], [inert], details:not([open]) > :not(summary)")
  ) {
    return false;
  }
  if (element.checkVisibility) return element.checkVisibility({ visibilityProperty: true });
  // Navigateurs sans checkVisibility et environnement de test sans moteur de rendu.
  if (getComputedStyle(element).visibility === "hidden") return false;
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (getComputedStyle(node).display === "none") return false;
  }
  return true;
}

// Un groupe radio coché compte pour une seule étape de tabulation.
function tabStops(container: HTMLElement) {
  const elements = Array.from(
    container.querySelectorAll<HTMLElement>(
      "a[href], button, input, textarea, select, details > summary:first-of-type, [tabindex]",
    ),
  ).filter((element) => element.tabIndex >= 0 && canFocus(element));
  const selected = elements.filter(
    (el): el is HTMLInputElement =>
      el instanceof HTMLInputElement && el.type === "radio" && el.checked,
  );
  return elements.filter((el) => {
    if (!(el instanceof HTMLInputElement) || el.type !== "radio" || !el.name) return true;
    return (
      el.checked || !selected.some((radio) => radio.form === el.form && radio.name === el.name)
    );
  });
}

interface FocusTrapOptions {
  onEscape?: () => void;
  initialFocus?: RefObject<HTMLElement | null>;
  /** Cible de repli quand le déclencheur initial a disparu entre-temps. */
  fallbackFocus?: RefObject<HTMLElement | null>;
  /** Libère la page dès le début de l’animation de sortie du dialogue. */
  active?: boolean;
}

/** Seul le dernier dialogue ouvert gère le clavier. Prévoir tabIndex={-1}
 * sur le conteneur si toutes les actions peuvent être désactivées. */
export function useFocusTrap<T extends HTMLElement>({
  onEscape,
  initialFocus,
  fallbackFocus,
  active = true,
}: FocusTrapOptions = {}): RefObject<T | null> {
  const containerRef = useRef<T>(null);
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;
  const initialFocusRef = useRef(initialFocus);
  initialFocusRef.current = initialFocus;

  useEffect(() => {
    const node = containerRef.current;
    if (!active || !node) return;
    const previousActive = document.activeElement;
    dialogs.push(node);
    const target = initialFocusRef.current?.current;
    const focusInside = () => {
      if (target && node.contains(target) && canFocus(target)) target.focus();
      if (!node.contains(document.activeElement)) (tabStops(node)[0] ?? node).focus();
    };
    focusInside();

    const onFocusIn = (event: FocusEvent) => {
      if (dialogs.at(-1) === node && !node.inert && !node.contains(event.target as Node)) {
        focusInside();
      }
    };
    // Écouter après les contrôles React et les menus internes. Même si la
    // disparition d’un contrôle a rendu le focus au body, Tab et Échap restent actifs.
    const onKeyDown = (event: KeyboardEvent) => {
      if (dialogs.at(-1) !== node || event.defaultPrevented || event.isComposing) return;
      if (event.key === "Escape" && onEscapeRef.current) {
        event.preventDefault();
        onEscapeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const stops = tabStops(node);
      const first = stops[0];
      const last = stops.at(-1);
      const focused = document.activeElement;
      if (
        !(focused instanceof HTMLElement) ||
        !stops.includes(focused) ||
        focused === (event.shiftKey ? first : last)
      ) {
        event.preventDefault();
        ((event.shiftKey ? last : first) ?? node).focus();
      }
    };
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKeyDown);
      dialogs.splice(dialogs.indexOf(node), 1);
      if (document.activeElement === document.body || node.contains(document.activeElement)) {
        const origin =
          previousActive instanceof HTMLElement &&
          previousActive !== document.body &&
          previousActive.isConnected &&
          canFocus(previousActive)
            ? previousActive
            : fallbackFocus?.current;
        // Une rotation peut masquer le déclencheur et laisser la cible de
        // repli hors écran. Dans ce cas, laisser le navigateur la révéler.
        origin?.focus({ preventScroll: origin === previousActive });
      }
    };
  }, [active, fallbackFocus]);

  // Pendant l’envoi, toutes les actions peuvent être désactivées en même temps.
  useEffect(() => {
    const node = containerRef.current;
    if (!node || dialogs.at(-1) !== node || document.activeElement === node) return;
    if (document.activeElement === document.body || document.activeElement?.matches(":disabled")) {
      (tabStops(node)[0] ?? node).focus();
    }
  });

  return containerRef;
}
