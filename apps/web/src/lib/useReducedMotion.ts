import { useCallback, useMemo, useSyncExternalStore } from "react";
import { reducedMotionQuery } from "@/lib/motion";

/** Au serveur, n’amorcer ni animation d’entrée ni minuterie.
 * Le réglage peut changer après l’ouverture de la page. */
export function useReducedMotion(): boolean {
  const media = useMemo(
    () => (typeof window !== "undefined" ? window.matchMedia?.(reducedMotionQuery) : undefined),
    [],
  );
  const subscribe = useCallback(
    (update: () => void) => {
      media?.addEventListener("change", update);
      return () => media?.removeEventListener("change", update);
    },
    [media],
  );
  return useSyncExternalStore(
    subscribe,
    () => media?.matches ?? true,
    () => true,
  );
}
