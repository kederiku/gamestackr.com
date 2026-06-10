import type { Favorite, FavoriteTarget } from "@gamestackr/api-client";
import { useCallback, useMemo } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";

type GameFavorite = Favorite & { game: NonNullable<Favorite["game"]> };
type VideoFavorite = Favorite & { video: NonNullable<Favorite["video"]> };

/**
 * Favoris mobile — REMOTE-only (user connecté). Lit `/v1/me/favorites/`, dérive
 * la membership (jeux + vidéos) pour l'état des boutons, et expose toggle /
 * remove (optimistic géré par les hooks api-client). Anonyme → liste vide +
 * les boutons poussent au login (cf. `FavoriteButton`). Parité anonyme en
 * Phase C (local-first).
 */
export function useFavorites() {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const { data, isLoading } = api.useFavoritesList({ enabled: isAuthenticated });
  const { mutate: toggleMutate } = api.useToggleFavorite();
  const { mutate: deleteMutate } = api.useDeleteFavorite();

  const items = useMemo<Favorite[]>(() => data?.results ?? [], [data]);
  const games = useMemo(() => items.filter((f): f is GameFavorite => f.game != null), [items]);
  const videos = useMemo(() => items.filter((f): f is VideoFavorite => f.video != null), [items]);

  const favoriteGameIds = useMemo(() => new Set(games.map((f) => f.game.id)), [games]);
  const favoriteVideoIds = useMemo(() => new Set(videos.map((f) => f.video.id)), [videos]);

  const isFavorite = useCallback(
    (target: FavoriteTarget) =>
      target.type === "game" ? favoriteGameIds.has(target.id) : favoriteVideoIds.has(target.id),
    [favoriteGameIds, favoriteVideoIds],
  );

  const toggle = useCallback((target: FavoriteTarget) => toggleMutate(target), [toggleMutate]);
  /** Supprime un favori par son id (pk du favori, pas de la cible). */
  const remove = useCallback((favoriteId: number) => deleteMutate(favoriteId), [deleteMutate]);

  return {
    items,
    games,
    videos,
    isLoading: isAuthenticated && isLoading,
    isFavorite,
    toggle,
    remove,
  };
}
