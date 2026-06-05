import { STALE_TIMES } from "@gamestackr/constants";
import { dehydrate, QueryClient } from "@tanstack/react-query";

/**
 * QueryClient jetable pour un `loader` de route.
 *
 * WHY : les `loader` prefetchent les données AU BUILD (prerender) puis renvoient
 *   l'état déshydraté. Le composant les enveloppe dans `<HydrationBoundary>` →
 *   les hooks `useQuery` existants (useGame, etc.) lisent le cache hydraté de
 *   façon SYNCHRONE pendant le rendu SSR → le corps de page est dans le HTML
 *   statique (lisible des crawlers IA non-JS). Côté client, l'état déshydraté
 *   hydrate le cache → pas de refetch / flash. Pas besoin de partager l'instance
 *   entre loader et rendu : le transfert se fait via l'état sérialisé.
 * `retry: false` : au prerender, on ne veut pas réessayer une route absente.
 */
export function makeLoaderClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: STALE_TIMES.catalog } },
  });
}

/** Ré-exporté pour les loaders (état à passer à `<HydrationBoundary state=…>`). */
export { dehydrate };
