import type { FavoriteType } from "@gamestackr/api-client";
import { useEffect, useRef } from "react";
import { useBulkUpsertFavorites, useMe } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";

const STORAGE_KEY = STORAGE_KEYS.favorites;

interface StoredEntry {
  type?: FavoriteType;
  targetId?: number;
}

/** Au passage anonyme → connecté, migre les favoris localStorage vers le compte
 *  en bulk, puis vide le storage. Même pattern que `useMigrateLocalWatchOnLogin`
 *  (1 run/session via `ranRef`, clear seulement si l'upload réussit). Le bulk
 *  n'envoie que `{type, id}` — le serveur résout/ignore les cibles invalides. */
export function useMigrateLocalFavoritesOnLogin(): void {
  const me = useMe();
  const { mutate: bulkUpsert } = useBulkUpsertFavorites();
  const ranRef = useRef(false);

  useEffect(() => {
    if (!me.data) return;
    if (ranRef.current) return;
    if (typeof window === "undefined") return;

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      ranRef.current = true;
      return;
    }

    let parsed: StoredEntry[];
    try {
      const p = JSON.parse(raw) as unknown;
      if (!Array.isArray(p)) {
        ranRef.current = true;
        return;
      }
      parsed = p as StoredEntry[];
    } catch {
      ranRef.current = true;
      return;
    }

    const items = parsed
      .filter(
        (it): it is { type: FavoriteType; targetId: number } =>
          (it.type === "game" || it.type === "playlist") &&
          typeof it.targetId === "number" &&
          it.targetId > 0,
      )
      .map((it) => ({ type: it.type, id: it.targetId }));

    if (items.length === 0) {
      ranRef.current = true;
      return;
    }

    ranRef.current = true;
    bulkUpsert(items, {
      onSuccess: () => {
        window.localStorage.removeItem(STORAGE_KEY);
      },
      // onError : storage intact, pas de retry dans la session (cf. watch sessions).
    });
  }, [me.data, bulkUpsert]);
}
