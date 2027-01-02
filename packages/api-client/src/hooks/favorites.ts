import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type {
  Favorite,
  FavoriteTarget,
  FavoriteToggleResponse,
  FavoriteType,
  PaginatedFavorites,
} from "../types";
import type { ApiHooksDeps } from "./deps";

/** Stale time long : les favoris bougent peu et les mutations invalident la
 *  liste. Un refetch au focus rattrape la sync multi-onglets/devices. */
const FAVORITES_STALE_TIME = 5 * 60 * 1000;

/** Hooks favoris (user authentifié) — jeux + playlists, modèle unifié. */
export function createFavoriteHooks({ fetcher }: ApiHooksDeps) {
  /** Tous les favoris de l'user (jeux + playlists) — sert le rendu de la page
   *  ET la dérivation de l'état des boutons (membership). Le total par user est
   *  borné ; on charge large (`page_size=200`). Désactivé tant qu'anonyme. */
  function useFavoritesList(options: { enabled: boolean }) {
    return useQuery({
      queryKey: queryKeys.favorites.list(),
      queryFn: () => fetcher<PaginatedFavorites>("/v1/me/favorites/?page_size=200"),
      enabled: options.enabled,
      staleTime: FAVORITES_STALE_TIME,
    });
  }

  /** Toggle d'un favori `{type, id}` → `{favorited}`. Invalide la liste au succès. */
  function useToggleFavorite() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (target: FavoriteTarget) =>
        fetcher<FavoriteToggleResponse>("/v1/me/favorites/toggle/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(target),
        }),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: queryKeys.favorites.all() });
      },
    });
  }

  /** Supprime un favori par pk (page favoris). Optimistic remove de la liste. */
  function useDeleteFavorite() {
    const qc = useQueryClient();
    const key = queryKeys.favorites.list();
    return useMutation({
      mutationFn: (id: number) => fetcher<void>(`/v1/me/favorites/${id}/`, { method: "DELETE" }),
      onMutate: async (id) => {
        await qc.cancelQueries({ queryKey: key });
        const previous = qc.getQueryData<PaginatedFavorites>(key);
        if (!previous) return;
        const optimistic = qc.setQueryData<PaginatedFavorites>(key, {
          ...previous,
          count: Math.max(0, previous.count - 1),
          results: previous.results.filter((f) => f.id !== id),
        });
        return { previous, optimistic };
      },
      onError: (_err, _id, context) => {
        // Une expiration a pu vider la file ou un nouveau compte la remplacer.
        // Annuler uniquement notre propre écriture, encore présente par référence.
        if (context?.optimistic && qc.getQueryData(key) === context.optimistic) {
          qc.setQueryData(key, context.previous);
        }
      },
      onSettled: () => {
        qc.invalidateQueries({ queryKey: queryKeys.favorites.all() });
      },
    });
  }

  /** Purge des favoris (optionnellement filtrée par type). */
  function useClearFavorites() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (type?: FavoriteType) =>
        fetcher<void>(`/v1/me/favorites/clear/${type ? `?type=${type}` : ""}`, {
          method: "DELETE",
        }),
      onSuccess: () => {
        qc.removeQueries({ queryKey: queryKeys.favorites.all() });
      },
    });
  }

  /** Bulk upsert — migration localStorage → backend au login. */
  function useBulkUpsertFavorites() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (items: FavoriteTarget[]) =>
        fetcher<Favorite[]>("/v1/me/favorites/bulk/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(items),
        }),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: queryKeys.favorites.all() });
      },
    });
  }

  return {
    useFavoritesList,
    useToggleFavorite,
    useDeleteFavorite,
    useClearFavorites,
    useBulkUpsertFavorites,
  };
}
