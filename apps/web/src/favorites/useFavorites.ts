import {
  type FavoriteEntry,
  type FavoritesApi,
  favoriteKey,
  remoteToFavoriteEntry,
  sanitizeLocalFavorites,
  useLocalFavoriteList,
} from "@gamestackr/api-client";
import { useEffect, useMemo, useState } from "react";
import { isUnauthorized } from "@/api/client";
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
  const session = api.useMe();
  const guest = isUnauthorized(session.error);
  const user = session.isSuccess ? session.data : undefined;
  const local = useLocalFavorites();
  const remote = api.useFavoritesList({ enabled: !!user });
  // Ne jamais basculer sur la file du navigateur pendant une panne de session.
  const failure =
    !guest && (session.isError || session.isPaused)
      ? "session"
      : user && (remote.isError || remote.isPaused)
        ? "favorites"
        : null;
  return {
    user,
    guest,
    local,
    remote,
    failure,
    isLoading: session.isLoading || (!!user && remote.isLoading),
    retry: failure === "session" ? session.refetch : remote.refetch,
  };
}

/** Le marque-page du lecteur et du panorama peut changer de cible en plein envoi. */
export function useFavoriteToggle(entry: FavoriteEntry) {
  const { user, guest, local, remote, isLoading, failure, retry } = useFavoriteSource();
  const { mutateAsync, isError, isSuccess } = api.useToggleFavorite();
  const { type, targetId } = entry;
  const key = `${user?.id}:${favoriteKey(type, targetId)}`;
  const [pending, setPending] = useState<{ key: string; active: boolean }>();
  const updating = pending?.key === key;
  const busy = isLoading || updating;
  const saved = guest
    ? local.isFavorite(type, targetId)
    : !!user &&
      !!remote.data?.results.some((item) => item.type === type && item[type]?.id === targetId);
  const active = updating ? pending.active : saved;

  // La mutation invalide la liste sans attendre sa réponse. Garder le retour
  // du clic pendant cette lecture, puis rendre la main au cache, même sur erreur.
  useEffect(() => {
    if (isError || (isSuccess && !remote.isFetching)) setPending(undefined);
  }, [isError, isSuccess, remote.isFetching]);

  function toggle() {
    if (busy) return;
    // Le serveur inverse la valeur actuelle. Relire d’abord un état inconnu
    // pour ne pas retirer par inadvertance un favori déjà enregistré.
    if (failure) return void retry();
    if (guest) return local.toggle(entry);
    if (!user) return;
    setPending({ key, active: !active });
    // Le panorama peut démonter le bouton avant la réponse. Le rappel passé
    // à mutate ne serait alors plus appelé, contrairement au rejet de la promesse.
    void mutateAsync({ type, id: targetId }).catch(() => {
      notify.error("Impossible de modifier ta file. Réessaie.");
    });
  }

  return { active, busy, toggle, failure, isLoading };
}

export function useFavorites() {
  const { user, guest, local, remote, isLoading, failure, retry } = useFavoriteSource();
  const { mutateAsync } = api.useDeleteFavorite();
  const items = useMemo(
    () =>
      guest ? local.items : user ? (remote.data?.results ?? []).map(remoteToFavoriteEntry) : [],
    [user, guest, remote.data, local.items],
  );

  async function remove(entry: FavoriteEntry) {
    if (isLoading) return;
    if (guest) return local.remove(entry.type, entry.targetId);
    if (!user || entry.serverId == null) return;
    try {
      await mutateAsync(entry.serverId);
    } catch {
      // La mutation partagée a déjà rétabli la carte dans le cache.
      notify.error("Impossible de retirer ce favori. Réessaie.");
    }
  }

  return { items, isLoading, remove, failure, retry };
}
