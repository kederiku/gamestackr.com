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

  // Sync `enabledRef` dans le corps du hook (pas dans un useEffect) : le
  // callback de l'observer peut lire la ref entre un render qui désactive
  // l'infinite scroll et l'exécution d'un effet post-peinture. Une mise à jour
  // synchrone au render élimine cette fenêtre stale (même pattern que
  // `onProgressRef` dans useYouTubePlayer).
  enabledRef.current = options?.enabled ?? true;

  // `onIntersect` change de référence à chaque render mais ne doit PAS recréer
  // l'observer (attaché à un DOM node précis ; le recréer perdrait
  // l'observation jusqu'au prochain mount/unmount). On garde la ref à jour
  // via effet — sa valeur n'est lue que de façon asynchrone (callback
  // d'intersection), donc le timing post-peinture est sans risque ici.
  useEffect(() => {
    onIntersectRef.current = onIntersect;
  }, [onIntersect]);

  const rootMargin = options?.rootMargin ?? "300px";

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!node) return;
      const observer = new IntersectionObserver(
        (entries) => {
          // Une notification en file peut survivre au retrait de la sentinelle.
          if (observerRef.current !== observer || !enabledRef.current) return;
          if (entries.at(-1)?.isIntersecting) {
            onIntersectRef.current();
          }
        },
        { rootMargin },
      );
      observerRef.current = observer;
      observer.observe(node);
    },
    [rootMargin],
  );

  // Cleanup au unmount du composant hôte
  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, []);

  return sentinelRef;
}
