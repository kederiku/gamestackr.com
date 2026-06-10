import {
  type ContinueWatchingEntry,
  dedupeByPlaylist,
  remoteToContinueEntry,
} from "@gamestackr/api-client";
import { useMemo } from "react";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";

/**
 * « Continuer à regarder » côté mobile — REMOTE-only (user connecté). Lit
 * `/v1/me/watch-sessions/continue/` (déjà dédoublonné serveur + filtré
 * `completed=false`, capé à 10), mappe vers `ContinueWatchingEntry` (shape
 * partagée web/mobile) et applique le dédoublonnage par playlist (pattern
 * Netflix). Anonyme → liste vide (la parité anonyme est différée en Phase C).
 */
export function useContinueWatching(): { items: ContinueWatchingEntry[]; isLoading: boolean } {
  const isAuthenticated = useAuthStore((s) => s.status === "authenticated");
  const { data, isLoading } = api.useWatchSessionsContinue({ enabled: isAuthenticated });

  const items = useMemo<ContinueWatchingEntry[]>(() => {
    if (!data) return [];
    return dedupeByPlaylist(data.map(remoteToContinueEntry));
  }, [data]);

  return { items, isLoading: isAuthenticated && isLoading };
}
