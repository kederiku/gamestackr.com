import {
  type FavoriteEntry,
  type FavoriteType,
  favoriteKey,
  isValidFavoriteEntry,
  LOCAL_FAVORITES_MAX_ENTRIES,
  remoteToFavoriteEntry,
} from "@gamestackr/api-client";
import { useCallback, useMemo } from "react";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { usePersistedList } from "@/lib/usePersistedList";

// Les types (`FavoriteEntry`, `FavoriteGame`, `FavoriteVideo`) et helpers purs
// (`favoriteKey`, validation, mapping API → entry) sont désormais centralisés
// dans `@gamestackr/api-client` (favorites/favoritesLocal), partageables avec
// le mobile. Ré-exportés ici pour préserver les imports existants.
export type { FavoriteEntry, FavoriteGame, FavoriteVideo } from "@gamestackr/api-client";
export { favoriteKey } from "@gamestackr/api-client";

const STORAGE_KEY = STORAGE_KEYS.favorites;
const MAX_ENTRIES = LOCAL_FAVORITES_MAX_ENTRIES;

/** Validation métier des entrées parsées. `serverId` est forcé à `null` :
 *  une entrée locale n'a jamais de pk backend. Module-level (stabilité
 *  requise par `usePersistedList`). */
function sanitize(parsed: unknown[]): FavoriteEntry[] {
  return parsed.filter(isValidFavoriteEntry).map((e) => ({ ...e, serverId: null }));
}

export interface FavoritesApi {
  items: FavoriteEntry[];
  isLoading: boolean;
  /** Membership — la cible est-elle déjà en favori ? */
  isFavorite(type: FavoriteType, targetId: number): boolean;
  /** Ajoute (si absent) ou retire (si présent) la cible. `entry` porte le
   *  snapshot complet pour la persistance locale ; le path remote n'envoie que
   *  `{type, targetId}` (le serveur a déjà la donnée). */
  toggle(entry: FavoriteEntry): void;
  /** Retire une cible (par type + id). Utilisé par la page favoris. */
  remove(type: FavoriteType, targetId: number): void;
  /** Purge (optionnellement filtrée par type). */
  clear(type?: FavoriteType): void;
}

/** Implémentation localStorage — visiteur anonyme (StorageEvent cross-tab via
 *  `usePersistedList`). */
export function useLocalFavorites(): FavoritesApi {
  const [items, setItems] = usePersistedList<FavoriteEntry>(STORAGE_KEY, sanitize);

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
              MAX_ENTRIES,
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

  return { items, isLoading: false, isFavorite, toggle, remove, clear };
}

/** Implémentation backend — user connecté. */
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

/** Hook unifié — bascule localStorage ↔ API selon `api.useMe()`. Surface identique
 *  dans les deux cas (cf. `useContinueWatching`). */
export function useFavorites(): FavoritesApi {
  const me = api.useMe();
  const isConnected = !!me.data;
  const local = useLocalFavorites();
  const remote = useRemoteFavorites(isConnected);
  return isConnected ? remote : local;
}
