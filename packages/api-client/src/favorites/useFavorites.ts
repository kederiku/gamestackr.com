import { useCallback, useMemo } from "react";
import type { createFavoriteHooks } from "../hooks/favorites";
import type { FavoriteType } from "../types";
import {
  type FavoriteEntry,
  favoriteKey,
  LOCAL_FAVORITES_MAX_ENTRIES,
  remoteToFavoriteEntry,
} from "./favoritesLocal";

export interface FavoritesApi {
  items: FavoriteEntry[];
  isLoading: boolean;
  isFavorite(type: FavoriteType, targetId: number): boolean;
  toggle(entry: FavoriteEntry): void;
  remove(type: FavoriteType, targetId: number): void;
  clear(type?: FavoriteType): void;
}

function useFavoriteMembership(items: FavoriteEntry[]) {
  const keys = useMemo(
    () => new Set(items.map((item) => favoriteKey(item.type, item.targetId))),
    [items],
  );
  return useCallback((type: FavoriteType, id: number) => keys.has(favoriteKey(type, id)), [keys]);
}

function withoutTarget(items: FavoriteEntry[], type: FavoriteType, id: number) {
  return items.filter((item) => item.type !== type || item.targetId !== id);
}

export function useLocalFavoriteList(
  items: FavoriteEntry[],
  setItems: (update: (current: FavoriteEntry[]) => FavoriteEntry[]) => void,
  isLoading: boolean,
): FavoritesApi {
  const isFavorite = useFavoriteMembership(items);
  const toggle = useCallback(
    (entry: FavoriteEntry) => {
      const addedAt = new Date().toISOString();
      setItems((current) => {
        // La liste peut évoluer entre deux actions ou être rejouée à l'hydratation.
        const remaining = withoutTarget(current, entry.type, entry.targetId);
        if (remaining.length !== current.length) return remaining;
        return [{ ...entry, serverId: null, addedAt }, ...current].slice(
          0,
          LOCAL_FAVORITES_MAX_ENTRIES,
        );
      });
    },
    [setItems],
  );

  const remove = useCallback(
    (type: FavoriteType, id: number) => {
      setItems((current) => withoutTarget(current, type, id));
    },
    [setItems],
  );

  const clear = useCallback(
    (type?: FavoriteType) => {
      setItems((current) => (type ? current.filter((it) => it.type !== type) : []));
    },
    [setItems],
  );

  return { items, isLoading, isFavorite, toggle, remove, clear };
}

export function useRemoteFavoriteList(
  api: ReturnType<typeof createFavoriteHooks>,
  enabled: boolean,
): FavoritesApi {
  const { data, isLoading } = api.useFavoritesList({ enabled });
  const { mutate: toggleFavorite } = api.useToggleFavorite();
  const { mutate: deleteFavorite } = api.useDeleteFavorite();
  const { mutate: clearFavorites } = api.useClearFavorites();

  const items = useMemo(() => (data?.results ?? []).map(remoteToFavoriteEntry), [data]);
  const isFavorite = useFavoriteMembership(items);
  const toggle = useCallback(
    (entry: FavoriteEntry) => {
      toggleFavorite({ type: entry.type, id: entry.targetId });
    },
    [toggleFavorite],
  );

  const remove = useCallback(
    (type: FavoriteType, id: number) => {
      const target = items.find(
        (item) => item.type === type && item.targetId === id && item.serverId != null,
      );
      if (target?.serverId != null) deleteFavorite(target.serverId);
      else toggleFavorite({ type, id });
    },
    [items, deleteFavorite, toggleFavorite],
  );

  const clear = useCallback((type?: FavoriteType) => clearFavorites(type), [clearFavorites]);
  return { items, isLoading: enabled && isLoading, isFavorite, toggle, remove, clear };
}
