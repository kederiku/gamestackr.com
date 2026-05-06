import { useCallback, useEffect, useRef } from "react";

interface InfiniteScrollOptions {
  /** Marge avant le bord du viewport pour déclencher onIntersect (défaut "300px"). */
  rootMargin?: string;
  /** Désactive temporairement l'observer (ex: déjà en train de fetch). */
  enabled?: boolean;
}

/** Renvoie un callback ref à attacher à un `<div>` sentinel placé en bas de la
 * liste. Quand cette div entre dans le viewport (selon `rootMargin`), `onIntersect`
 * est appelé.
 *
 * Utilise un callback ref plutôt que `useRef` + `useEffect` pour éviter une
 * fenêtre de timing classique : si la sentinel est rendue conditionnellement
 * (ex: pas avant que `isLoading` passe à false), un useEffect avec un useRef
 * peut être exécuté quand le node n'existe pas encore et ne jamais re-run
 * ensuite. Le callback ref est appelé par React au mount/unmount du DOM node,
 * exactement quand on en a besoin.
 *
 * Exemple :
 * ```tsx
 * const sentinelRef = useInfiniteScroll(() => fetchNextPage(), {
 *   enabled: hasNextPage && !isFetchingNextPage,
 * });
 * // ...
 * <div ref={sentinelRef} className="h-1" />
 * ```
 */
export function useInfiniteScroll(onIntersect: () => void, options?: InfiniteScrollOptions) {
  const observerRef = useRef<IntersectionObserver | null>(null);
  const onIntersectRef = useRef(onIntersect);
  const enabledRef = useRef(options?.enabled ?? true);

  // Garde les refs à jour sans recréer l'observer (l'observer est attaché à
  // un DOM node spécifique ; le recréer ferait perdre l'observation jusqu'au
  // prochain mount/unmount du node).
  useEffect(() => {
    onIntersectRef.current = onIntersect;
  }, [onIntersect]);

  useEffect(() => {
    enabledRef.current = options?.enabled ?? true;
  }, [options?.enabled]);

  const rootMargin = options?.rootMargin ?? "300px";

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      observerRef.current?.disconnect();
      if (!node) return;
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting && enabledRef.current) {
            onIntersectRef.current();
          }
        },
        { rootMargin },
      );
      observer.observe(node);
      observerRef.current = observer;
    },
    [rootMargin],
  );

  // Cleanup au unmount du composant hôte
  useEffect(() => {
    return () => observerRef.current?.disconnect();
  }, []);

  return sentinelRef;
}
