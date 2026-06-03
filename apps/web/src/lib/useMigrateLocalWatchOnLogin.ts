import { useEffect, useRef } from "react";
import { useBulkUpsertWatchSessions, useMe } from "@/api/queries";
import { STORAGE_KEYS } from "@/lib/storageKeys";

const STORAGE_KEY = STORAGE_KEYS.continueWatching;

interface StoredEntry {
  videoId?: number;
  progressSeconds?: number;
}

/** Au passage anonyme → connecté, push l'historique localStorage de
 *  « continue à regarder » vers le backend en bulk, puis clear le storage.
 *
 *  WHY : un visiteur qui crée un compte attend de retrouver son historique.
 *    On évite que sa progression accumulée soit perdue après le login. La
 *    migration ne tourne qu'UNE fois par session (`ranRef`) — si l'user se
 *    déconnecte/reconnecte, on ne re-tape pas l'endpoint (le storage est
 *    déjà vide). Stockée comme hook autonome pour pouvoir être appelée une
 *    seule fois depuis le layout root (vs greffer la logique dans
 *    `useContinueWatching` qui serait monté plusieurs fois).
 *  STRUCTURE :
 *    - Observe `useMe().data` (transition undefined → User).
 *    - Lit `localStorage[STORAGE_KEY]`, extrait `(video_id, progress_seconds)`.
 *    - POST `/v1/me/watch-sessions/bulk/`.
 *    - Onsuccess : clear le storage (l'API devient la source de vérité).
 *    - Failsafe : si le storage est corrompu ou si la mutation throw, on
 *      laisse les données en place — l'user pourra retenter au prochain mount
 *      via refresh.
 *  EDGE : entrées avec `videoId` manquant/invalide (legacy) → ignorées.
 *    On ne clear que si l'upload réussit (sinon perte irréversible).
 */
export function useMigrateLocalWatchOnLogin(): void {
  const me = useMe();
  const { mutate: bulkUpsert } = useBulkUpsertWatchSessions();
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
        (it): it is { videoId: number; progressSeconds: number } =>
          typeof it.videoId === "number" &&
          it.videoId > 0 &&
          typeof it.progressSeconds === "number",
      )
      .map((it) => ({ video_id: it.videoId, progress_seconds: it.progressSeconds }));

    if (items.length === 0) {
      ranRef.current = true;
      return;
    }

    ranRef.current = true;
    bulkUpsert(items, {
      onSuccess: () => {
        // Source de vérité = backend désormais — on vide le storage local
        // pour éviter une double-source qui divergerait.
        window.localStorage.removeItem(STORAGE_KEY);
      },
      onError: () => {
        // On laisse le storage intact (pas de perte de données). `ranRef`
        // reste true : on ne re-tape PAS le backend dans la session courante
        // si l'endpoint est down. Une nouvelle tentative aura lieu au prochain
        // montage de l'app (refresh / réouverture d'onglet).
      },
    });
    // Dépend de la fonction de mutation STABLE (`bulkUpsert`) et non de l'objet
    // mutation entier (nouvelle référence à chaque render → re-runs inutiles).
  }, [me.data, bulkUpsert]);
}
