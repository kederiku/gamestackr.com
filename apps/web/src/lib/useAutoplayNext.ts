import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "gs:autoplay-next";

/**
 * Préférence « lecture auto de l'épisode suivant », persistée en localStorage.
 *
 * WHY : sur une plateforme de Let's Play, enchaîner automatiquement l'épisode
 *   suivant est le comportement attendu (YouTube/Netflix). On laisse toutefois
 *   l'utilisateur le désactiver, et on retient son choix entre les visites.
 * SSR : le 1er rendu utilise TOUJOURS le défaut (activé) — la valeur stockée
 *   est lue dans un `useEffect` au mount, ce qui évite tout mismatch
 *   d'hydratation (le serveur n'a pas accès au localStorage).
 */
export function useAutoplayNext(): { enabled: boolean; toggle: () => void } {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored !== null) setEnabled(stored === "1");
    } catch {
      // localStorage indisponible (mode privé strict) → on garde le défaut.
    }
  }, []);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Persistance best-effort.
      }
      return next;
    });
  }, []);

  return { enabled, toggle };
}
