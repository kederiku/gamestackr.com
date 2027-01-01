import {
  type FavoritesApi,
  sanitizeLocalFavorites,
  useLocalFavoriteList,
  useRemoteFavoriteList,
} from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { createPersistedList } from "@/lib/usePersistedList";

export type {
  FavoriteEntry,
  FavoriteGame,
  FavoritesApi,
  FavoriteVideo,
} from "@gamestackr/api-client";
export { favoriteKey } from "@gamestackr/api-client";

const useStoredFavorites = createPersistedList(STORAGE_KEYS.favorites, sanitizeLocalFavorites);

export function useLocalFavorites(): FavoritesApi {
  const [items, setItems] = useStoredFavorites();
  return useLocalFavoriteList(items, setItems, false);
}

export function useFavorites(): FavoritesApi {
  const connected = !!api.useMe().data;
  const local = useLocalFavorites();
  const remote = useRemoteFavoriteList(api, connected);
  return connected ? remote : local;
}
