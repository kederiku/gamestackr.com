import { ApiError, queryKeys, retryPolicy } from "@gamestackr/api-client";
import { STALE_TIMES } from "@gamestackr/constants";
import { QueryClient } from "@tanstack/react-query";

export function createWebQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      // `retryPolicy` partagée (api-client) : pas de retry sur les 4xx
      // (déterministes — l'ancien `retry: 1` re-tentait même les 404),
      // 2 tentatives max sur erreurs réseau / 5xx. Alignée avec le mobile.
      queries: { retry: retryPolicy, staleTime: STALE_TIMES.user, refetchOnWindowFocus: false },
      // Une action explicite doit échouer immédiatement hors ligne. La relancer
      // à la reconnexion pourrait envoyer un formulaire déjà abandonné.
      mutations: { networkMode: "always", retry: false },
    },
  });
  // Un nouveau bouton de favori ne doit pas à lui seul refaire /me/ et le
  // renouvellement du cookie. Le bouton de relance appelle toujours refetch.
  client.setQueryDefaults(queryKeys.me(), {
    retryOnMount: ({ state }) => {
      const { error, errorUpdatedAt } = state;
      if (!(error instanceof ApiError)) return true;
      if (error.status !== 401 && error.status !== 429) return true;
      return Date.now() - errorUpdatedAt >= STALE_TIMES.user;
    },
  });
  return client;
}
