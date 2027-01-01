import {
  type FavoritesApi,
  useLocalFavoriteList,
  useRemoteFavoriteList,
} from "@gamestackr/api-client";
import { useEffect } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { useLocalFavoritesStore } from "./localFavorites";

export type {
  FavoriteEntry,
  FavoriteGame,
  FavoritesApi,
  FavoriteVideo,
} from "@gamestackr/api-client";
export { favoriteKey } from "@gamestackr/api-client";

export function useLocalFavorites(): FavoritesApi {
  const items = useLocalFavoritesStore((s) => s.items);
  const hydrated = useLocalFavoritesStore((s) => s.hydrated);
  const setItems = useLocalFavoritesStore((s) => s.setItems);
  const hydrate = useLocalFavoritesStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return useLocalFavoriteList(items, setItems, !hydrated);
}

export function useFavorites(): FavoritesApi {
  const connected = useAuthStore((s) => s.status === "authenticated");
  const local = useLocalFavorites();
  const remote = useRemoteFavoriteList(api, connected);
  return connected ? remote : local;
}
