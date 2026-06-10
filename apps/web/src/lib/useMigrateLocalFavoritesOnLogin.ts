import type { FavoriteTarget, FavoriteType } from "@gamestackr/api-client";
import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useMigrateLocalDataOnLogin } from "@/lib/useMigrateLocalDataOnLogin";

const STORAGE_KEY = STORAGE_KEYS.favorites;

interface StoredEntry {
  type?: FavoriteType;
  targetId?: number;
}

/** Extrait le payload bulk `{type, id}[]` des entrées stockées. Les cibles
 *  invalides (legacy / corrompues) sont ignorées. Module-level (stabilité
 *  requise par `useMigrateLocalDataOnLogin`). */
function toPayload(parsed: unknown[]): FavoriteTarget[] {
  return (parsed as StoredEntry[])
    .filter(
      (it): it is { type: FavoriteType; targetId: number } =>
        (it.type === "game" || it.type === "video") &&
        typeof it.targetId === "number" &&
        it.targetId > 0,
    )
    .map((it) => ({ type: it.type, id: it.targetId }));
}

/** Au passage anonyme → connecté, migre les favoris localStorage vers le compte
 *  en bulk, puis vide le storage. Paramétrage de `useMigrateLocalDataOnLogin`
 *  (même machine que `useMigrateLocalWatchOnLogin`). Le bulk n'envoie que
 *  `{type, id}` — le serveur résout/ignore les cibles invalides. */
export function useMigrateLocalFavoritesOnLogin(): void {
  const { mutate: bulkUpsert } = api.useBulkUpsertFavorites();
  useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, bulkUpsert);
}
