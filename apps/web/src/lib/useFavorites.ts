import type { Favorite, FavoriteType } from "@gamestackr/api-client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useClearFavorites,
  useDeleteFavorite,
  useFavoritesList,
  useMe,
  useToggleFavorite,
} from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";

/** Cible nichée d'un favori telle que rendue par l'API (GameListSerializer pour
 *  un jeu, PlaylistRowSerializer pour une playlist). On réutilise les types du
 *  schéma `Favorite` pour garantir la compat avec les cards côté UI. */
export type FavoriteGame = NonNullable<Favorite["game"]>;
export type FavoritePlaylist = NonNullable<Favorite["playlist"]>;

/** Snapshot unifié d'un favori — surface identique entre localStorage (visiteur
 *  anonyme) et API (user connecté), pour que la page favoris et les boutons
 *  consomment la même shape (cf. `ContinueWatchingEntry`). */
export interface FavoriteEntry {
  type: FavoriteType;
  /** id Django de la cible (`game.id` ou `playlist.id`) — clé de membership. */
  targetId: number;
  /** ISO timestamp de l'ajout (tri DESC). */
  addedAt: string;
  /** pk du favori côté backend (remote) — `null` en local. Sert au DELETE par pk. */
  serverId: number | null;
  /** Cible nichée pour rendre la card (l'une des deux selon `type`). */
  game: FavoriteGame | null;
  playlist: FavoritePlaylist | null;
}

const STORAGE_KEY = STORAGE_KEYS.favorites;
/** Garde-fou : un localStorage anonyme borné évite un payload de migration absurde. */
const MAX_ENTRIES = 500;

/** Clé de membership `type:id` (un jeu et une playlist de même id ne collisionnent pas). */
export function favoriteKey(type: FavoriteType, targetId: number): string {
  return `${type}:${targetId}`;
}

function isValidEntry(it: unknown): it is FavoriteEntry {
  if (typeof it !== "object" || it === null) return false;
  const e = it as Partial<FavoriteEntry>;
  return (
    (e.type === "game" || e.type === "playlist") &&
    typeof e.targetId === "number" &&
    typeof e.addedAt === "string" &&
    (e.type === "game" ? e.game != null : e.playlist != null)
  );
}

function readStorage(): FavoriteEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidEntry).map((e) => ({ ...e, serverId: null }));
  } catch {
    return [];
  }
}

function writeStorage(items: FavoriteEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // localStorage plein/désactivé (mode privé) — échec silencieux.
  }
}

function remoteToEntry(f: Favorite): FavoriteEntry {
  const targetId = f.game ? f.game.id : (f.playlist?.id ?? 0);
  return {
    type: f.type as FavoriteType,
    targetId,
    addedAt: f.created_at,
    serverId: f.id,
    game: f.game ?? null,
    playlist: f.playlist ?? null,
  };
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

/** Implémentation localStorage — visiteur anonyme (StorageEvent cross-tab). */
export function useLocalFavorites(): FavoritesApi {
  const [items, setItems] = useState<FavoriteEntry[]>(() => readStorage());

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setItems(readStorage());
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const keys = useMemo(
    () => new Set(items.map((it) => favoriteKey(it.type, it.targetId))),
    [items],
  );

  const isFavorite = useCallback(
    (type: FavoriteType, targetId: number) => keys.has(favoriteKey(type, targetId)),
    [keys],
  );

  const toggle = useCallback((entry: FavoriteEntry) => {
    setItems((current) => {
      const k = favoriteKey(entry.type, entry.targetId);
      const exists = current.some((it) => favoriteKey(it.type, it.targetId) === k);
      const next = exists
        ? current.filter((it) => favoriteKey(it.type, it.targetId) !== k)
        : [{ ...entry, serverId: null, addedAt: new Date().toISOString() }, ...current].slice(
            0,
            MAX_ENTRIES,
          );
      writeStorage(next);
      return next;
    });
  }, []);

  const remove = useCallback((type: FavoriteType, targetId: number) => {
    setItems((current) => {
      const k = favoriteKey(type, targetId);
      const next = current.filter((it) => favoriteKey(it.type, it.targetId) !== k);
      writeStorage(next);
      return next;
    });
  }, []);

  const clear = useCallback((type?: FavoriteType) => {
    setItems((current) => {
      const next = type ? current.filter((it) => it.type !== type) : [];
      writeStorage(next);
      return next;
    });
  }, []);

  return { items, isLoading: false, isFavorite, toggle, remove, clear };
}

/** Implémentation backend — user connecté. */
function useRemoteFavorites(enabled: boolean): FavoritesApi {
  const { data, isLoading } = useFavoritesList({ enabled });
  const { mutate: toggleMutate } = useToggleFavorite();
  const { mutate: deleteMutate } = useDeleteFavorite();
  const { mutate: clearMutate } = useClearFavorites();

  const items = useMemo<FavoriteEntry[]>(() => (data?.results ?? []).map(remoteToEntry), [data]);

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

/** Hook unifié — bascule localStorage ↔ API selon `useMe()`. Surface identique
 *  dans les deux cas (cf. `useContinueWatching`). */
export function useFavorites(): FavoritesApi {
  const me = useMe();
  const isConnected = !!me.data;
  const local = useLocalFavorites();
  const remote = useRemoteFavorites(isConnected);
  return isConnected ? remote : local;
}
