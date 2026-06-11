import {
  type FavoriteEntry,
  type FavoriteType,
  favoriteKey,
  LOCAL_FAVORITES_MAX_ENTRIES,
  remoteToFavoriteEntry,
} from "@gamestackr/api-client";
import { useCallback, useEffect, useMemo } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { useLocalFavoritesStore } from "./localFavorites";

// Types ré-exportés pour les consommateurs (écran favoris, FavoriteButton) —
// même convention que `apps/web/src/lib/useFavorites.ts`.
export type { FavoriteEntry, FavoriteGame, FavoriteVideo } from "@gamestackr/api-client";
export { favoriteKey } from "@gamestackr/api-client";

/** Surface unifiée — identique au `FavoritesApi` web (`apps/web/src/lib/useFavorites.ts`). */
export interface FavoritesApi {
  items: FavoriteEntry[];
  isLoading: boolean;
  /** Membership — la cible est-elle déjà en favori ? */
  isFavorite(type: FavoriteType, targetId: number): boolean;
  /** Ajoute (si absent) ou retire (si présent) la cible. `entry` porte le
   *  snapshot complet pour la persistance locale ; le path remote n'envoie que
   *  `{type, targetId}` (le serveur a déjà la donnée). */
  toggle(entry: FavoriteEntry): void;
  /** Retire une cible (par type + id). Utilisé par l'écran favoris. */
  remove(type: FavoriteType, targetId: number): void;
  /** Purge (optionnellement filtrée par type). */
  clear(type?: FavoriteType): void;
}

/** Implémentation AsyncStorage — visiteur anonyme. Mêmes règles métier que le
 *  web (cap `LOCAL_FAVORITES_MAX_ENTRIES`, dédup par `favoriteKey`, insertion
 *  en tête). `isLoading` reflète l'hydratation (AsyncStorage est asynchrone,
 *  contrairement au localStorage web). */
export function useLocalFavorites(): FavoritesApi {
  const items = useLocalFavoritesStore((s) => s.items);
  const hydrated = useLocalFavoritesStore((s) => s.hydrated);
  const setItems = useLocalFavoritesStore((s) => s.setItems);
  const hydrate = useLocalFavoritesStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const keys = useMemo(
    () => new Set(items.map((it) => favoriteKey(it.type, it.targetId))),
    [items],
  );

  const isFavorite = useCallback(
    (type: FavoriteType, targetId: number) => keys.has(favoriteKey(type, targetId)),
    [keys],
  );

  const toggle = useCallback(
    (entry: FavoriteEntry) => {
      setItems((current) => {
        const k = favoriteKey(entry.type, entry.targetId);
        const exists = current.some((it) => favoriteKey(it.type, it.targetId) === k);
        return exists
          ? current.filter((it) => favoriteKey(it.type, it.targetId) !== k)
          : [{ ...entry, serverId: null, addedAt: new Date().toISOString() }, ...current].slice(
              0,
              LOCAL_FAVORITES_MAX_ENTRIES,
            );
      });
    },
    [setItems],
  );

  const remove = useCallback(
    (type: FavoriteType, targetId: number) => {
      setItems((current) => {
        const k = favoriteKey(type, targetId);
        return current.filter((it) => favoriteKey(it.type, it.targetId) !== k);
      });
    },
    [setItems],
  );

  const clear = useCallback(
    (type?: FavoriteType) => {
      setItems((current) => (type ? current.filter((it) => it.type !== type) : []));
    },
    [setItems],
  );

  return { items, isLoading: !hydrated, isFavorite, toggle, remove, clear };
}

/** Implémentation backend — user connecté (optimistic géré par les hooks
 *  api-client). */
function useRemoteFavorites(enabled: boolean): FavoritesApi {
  const { data, isLoading } = api.useFavoritesList({ enabled });
  const { mutate: toggleMutate } = api.useToggleFavorite();
  const { mutate: deleteMutate } = api.useDeleteFavorite();
  const { mutate: clearMutate } = api.useClearFavorites();

  const items = useMemo<FavoriteEntry[]>(
    () => (data?.results ?? []).map(remoteToFavoriteEntry),
    [data],
  );

  const keys = useMemo(
    () => new Set(items.map((it) => favoriteKey(it.type, it.targetId))),
    [items],
  );

  const isFavorite = useCallback(
    (type: FavoriteType, targetId: number) => keys.has(favoriteKey(type, targetId)),
    [keys],
  );

  const toggle = useCallback(
    (entry: FavoriteEntry) => {
      toggleMutate({ type: entry.type, id: entry.targetId });
    },
    [toggleMutate],
  );

  const remove = useCallback(
    (type: FavoriteType, targetId: number) => {
      const target = items.find(
        (it) => it.type === type && it.targetId === targetId && it.serverId != null,
      );
      // Pas de serverId connu (cache pas encore résolu) → on retombe sur le
      // toggle (idempotent côté serveur : retire la cible existante).
      if (target?.serverId != null) deleteMutate(target.serverId);
      else toggleMutate({ type, id: targetId });
    },
    [items, deleteMutate, toggleMutate],
  );

  const clear = useCallback((type?: FavoriteType) => clearMutate(type), [clearMutate]);

  return { items, isLoading: enabled && isLoading, isFavorite, toggle, remove, clear };
}

/**
 * Hook unifié — bascule AsyncStorage (anonyme) ↔ API (connecté), surface
 * identique dans les deux cas. Miroir du `useFavorites` web ; le gating se
 * fait sur `useAuthStore` (pattern mobile) plutôt que `api.useMe()`. Les
 * favoris locaux sont migrés vers le compte au login
 * (cf. `useMigrateLocalFavoritesOnLogin`).
 */
export function useFavorites(): FavoritesApi {
  const isConnected = useAuthStore((s) => s.status === "authenticated");
  const local = useLocalFavorites();
  const remote = useRemoteFavorites(isConnected);
  return isConnected ? remote : local;
}
