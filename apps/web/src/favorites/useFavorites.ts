import {
  type FavoriteEntry,
  type FavoritesApi,
  favoriteKey,
  remoteToFavoriteEntry,
  sanitizeLocalFavorites,
  useLocalFavoriteList,
} from "@gamestackr/api-client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { notify } from "@/lib/toast";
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

function useFavoriteSource() {
  const { data: user, isLoading } = api.useMe();
  const local = useLocalFavorites();
  const remote = api.useFavoritesList({ enabled: !!user });
  return { user, local, remote, isLoading: isLoading || (!!user && remote.isLoading) };
}

/** Le marque-page du lecteur et du panorama peut changer de cible en plein envoi. */
export function useFavoriteToggle(entry: FavoriteEntry) {
  const { user, local, remote, isLoading } = useFavoriteSource();
  const { mutateAsync, isError, isSuccess } = api.useToggleFavorite();
  const { type, targetId } = entry;
  const key = `${user?.id}:${favoriteKey(type, targetId)}`;
  const [pending, setPending] = useState<{ key: string; active: boolean }>();
  const updating = pending?.key === key;
  const busy = isLoading || updating;
  const saved = user
    ? (remote.data?.results.some((item) => item.type === type && item[type]?.id === targetId) ??
      false)
    : local.isFavorite(type, targetId);
  const active = updating ? pending.active : saved;

  // La mutation invalide la liste sans attendre sa réponse. Garder le retour
  // du clic pendant cette lecture, puis rendre la main au cache, même sur erreur.
  useEffect(() => {
    if (isError || (isSuccess && !remote.isFetching)) setPending(undefined);
  }, [isError, isSuccess, remote.isFetching]);

  function toggle() {
    if (busy) return;
    if (!user) return local.toggle(entry);
    setPending({ key, active: !active });
    // Le panorama peut démonter le bouton avant la réponse. Le rappel passé
    // à mutate ne serait alors plus appelé, contrairement au rejet de la promesse.
    void mutateAsync({ type, id: targetId }).catch(() => {
      notify.error("Impossible de modifier ta file. Réessaie.");
    });
  }

  return { active, busy, toggle };
}

export function useFavorites() {
  const { user, local, remote, isLoading } = useFavoriteSource();
  const { mutateAsync } = api.useDeleteFavorite();
  const items = useMemo(
    () => (user ? (remote.data?.results ?? []).map(remoteToFavoriteEntry) : local.items),
    [user, remote.data, local.items],
  );

  async function remove(entry: FavoriteEntry) {
    if (isLoading) return;
    if (!user) return local.remove(entry.type, entry.targetId);
    if (entry.serverId == null) return;
    try {
      await mutateAsync(entry.serverId);
    } catch {
      // La mutation partagée a déjà rétabli la carte dans le cache.
      notify.error("Impossible de retirer ce favori. Réessaie.");
    }
  }

  return { items, isLoading, remove };
}
