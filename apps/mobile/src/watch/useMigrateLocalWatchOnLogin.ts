import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { CONTINUE_WATCHING_STORAGE_KEY, clearLocalContinueWatching } from "./localContinueWatching";

interface StoredEntry {
  videoId?: number;
  progressSeconds?: number;
}

/** Extrait le payload bulk `{video_id, progress_seconds}[]` des entrées
 *  stockées. Entrées avec `videoId` manquant/invalide (legacy / corrompues) →
 *  ignorées. Mêmes règles que le web
 *  (`apps/web/src/lib/useMigrateLocalWatchOnLogin.ts`). */
function toPayload(parsed: unknown[]): { video_id: number; progress_seconds: number }[] {
  return (parsed as StoredEntry[])
    .filter(
      (it): it is { videoId: number; progressSeconds: number } =>
        typeof it?.videoId === "number" && it.videoId > 0 && typeof it.progressSeconds === "number",
    )
    .map((it) => ({ video_id: it.videoId, progress_seconds: it.progressSeconds }));
}

/**
 * Au passage anonyme → connecté, migre l'historique de visionnage AsyncStorage
 * (« continue à regarder ») vers le compte en bulk, puis vide le storage local
 * — équivalent mobile de `useMigrateLocalWatchOnLogin` web, monté dans
 * `app/_layout.tsx` à côté de la migration des favoris.
 *
 * COMPORTEMENT (identique au web et à `useMigrateLocalFavoritesOnLogin`) :
 *   - Observe la transition vers `authenticated` (store auth — couvre le login
 *     en session ET la session restaurée au boot, ce qui sert de retry si une
 *     migration précédente a échoué).
 *   - 1 run max par session (`ranRef`) — un payload vide / corrompu marque le
 *     run comme fait, pas de retry sur de la donnée invalide.
 *   - Le bulk n'envoie que `{video_id, progress_seconds}` — le serveur
 *     recalcule `completed` et ignore les vidéos inconnues. Au succès : purge
 *     du local (l'API devient la source de vérité). En erreur : storage
 *     intact, nouvelle tentative au prochain démarrage de l'app.
 */
export function useMigrateLocalWatchOnLogin(): void {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const { mutate: bulkUpsert } = api.useBulkUpsertWatchSessions();
  const ranRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (ranRef.current) return;
    ranRef.current = true;

    void (async () => {
      let parsed: unknown[];
      try {
        const raw = await AsyncStorage.getItem(CONTINUE_WATCHING_STORAGE_KEY);
        if (!raw) return;
        const p = JSON.parse(raw) as unknown;
        if (!Array.isArray(p)) return;
        parsed = p;
      } catch {
        // Storage illisible / payload corrompu → pas de retry dans la session.
        return;
      }

      const items = toPayload(parsed);
      if (items.length === 0) return;

      bulkUpsert(items, {
        onSuccess: () => {
          // Source de vérité = backend désormais — on purge le local pour
          // éviter une double-source qui divergerait.
          clearLocalContinueWatching();
        },
        // onError implicite : storage intact (pas de perte de données),
        // pas de retry dans la session courante.
      });
    })();
  }, [isAuthenticated, bulkUpsert]);
}
