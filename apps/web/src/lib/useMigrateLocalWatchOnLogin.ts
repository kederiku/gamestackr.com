import { api } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useMigrateLocalDataOnLogin } from "@/lib/useMigrateLocalDataOnLogin";

const STORAGE_KEY = STORAGE_KEYS.continueWatching;

interface StoredEntry {
  videoId?: number;
  progressSeconds?: number;
}

/** Extrait le payload bulk `{video_id, progress_seconds}[]` des entrées
 *  stockées. Entrées avec `videoId` manquant/invalide (legacy) → ignorées.
 *  Module-level (stabilité requise par `useMigrateLocalDataOnLogin`). */
function toPayload(parsed: unknown[]): { video_id: number; progress_seconds: number }[] {
  return (parsed as StoredEntry[])
    .filter(
      (it): it is { videoId: number; progressSeconds: number } =>
        typeof it.videoId === "number" && it.videoId > 0 && typeof it.progressSeconds === "number",
    )
    .map((it) => ({ video_id: it.videoId, progress_seconds: it.progressSeconds }));
}

/** Au passage anonyme → connecté, push l'historique localStorage de
 *  « continue à regarder » vers le backend en bulk, puis clear le storage.
 *  Paramétrage de `useMigrateLocalDataOnLogin` (la machine — 1 run/session,
 *  parse défensif, clear seulement si l'upload réussit — y est documentée).
 *  Hook autonome appelé une seule fois depuis le layout root (vs greffer la
 *  logique dans `useContinueWatching` qui serait monté plusieurs fois). */
export function useMigrateLocalWatchOnLogin(): void {
  const { mutate: bulkUpsert } = api.useBulkUpsertWatchSessions();
  useMigrateLocalDataOnLogin(STORAGE_KEY, toPayload, bulkUpsert);
}
