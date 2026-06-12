import type { FavoriteTarget, FavoriteType } from "@gamestackr/api-client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { clearLocalFavorites, FAVORITES_STORAGE_KEY } from "./localFavorites";

interface StoredEntry {
  type?: FavoriteType;
  targetId?: number;
}

/** Extrait le payload bulk `{type, id}[]` des entrées stockées. Les cibles
 *  invalides (legacy / corrompues) sont ignorées. Mêmes règles que le web
 *  (`apps/web/src/lib/useMigrateLocalFavoritesOnLogin.ts`). */
function toPayload(parsed: unknown[]): FavoriteTarget[] {
  return (parsed as StoredEntry[])
    .filter(
      (it): it is { type: FavoriteType; targetId: number } =>
        (it?.type === "game" || it?.type === "video") &&
        typeof it.targetId === "number" &&
        it.targetId > 0,
    )
    .map((it) => ({ type: it.type, id: it.targetId }));
}

/**
 * Au passage anonyme → connecté, migre les favoris AsyncStorage vers le compte
 * en bulk, puis vide le storage local — équivalent mobile de
 * `useMigrateLocalFavoritesOnLogin` web, monté dans `app/_layout.tsx`.
 *
 * COMPORTEMENT (identique au web) :
 *   - Observe la transition vers `authenticated` (store auth — couvre le login
 *     en session ET la session restaurée au boot, ce qui sert de retry si une
 *     migration précédente a échoué).
 *   - 1 run max par session (`ranRef`) — un payload vide / corrompu marque le
 *     run comme fait, pas de retry sur de la donnée invalide.
 *   - Le bulk n'envoie que `{type, id}` — le serveur résout/ignore les cibles
 *     invalides. Au succès : purge du local (l'API devient la source de
 *     vérité). En erreur : storage intact, nouvelle tentative au prochain
 *     démarrage de l'app.
 */
export function useMigrateLocalFavoritesOnLogin(): void {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const { mutate: bulkUpsert } = api.useBulkUpsertFavorites();
  const ranRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (ranRef.current) return;
    ranRef.current = true;

    void (async () => {
      let parsed: unknown[];
      try {
        const raw = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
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
          clearLocalFavorites();
        },
        // onError implicite : storage intact (pas de perte de données),
        // pas de retry dans la session courante.
      });
    })();
  }, [isAuthenticated, bulkUpsert]);
}
