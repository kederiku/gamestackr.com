import { type ContinueWatchingEntry, isCompleted } from "@gamestackr/api-client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createPersistedListStore } from "@/lib/persistedListStore";

/**
 * Store AsyncStorage de la progression de lecture ANONYME — équivalent mobile
 * du path localStorage de `apps/web/src/lib/useContinueWatching.ts`
 * (useLocalContinueWatching).
 *
 * WHY : un visiteur anonyme doit pouvoir reprendre ses Let's Play sans compte
 *   (parité web). La shape (`ContinueWatchingEntry`), le seuil de complétion
 *   (`isCompleted`) et le dédoublonnage viennent de `@gamestackr/api-client`
 *   (watch/watchTracking) — partagés web ↔ mobile. Le scaffolding de
 *   persistance vient de `createPersistedListStore` (même socle que
 *   `useRecentlyViewed` et `localFavorites`).
 * RÈGLES (identiques au web) : TTL 14 jours, cap 10 entrées, `completed` ne
 *   redescend JAMAIS à false (cf. `WatchSession.recompute_completed` backend).
 * FORMAT : tableau JSON nu de `ContinueWatchingEntry`, identique au format
 *   localStorage web — la migration au login lit la même shape.
 */

// Clé alignée sur la clé localStorage web (`STORAGE_KEYS.continueWatching`) —
// namespace AsyncStorage propre à l'app, pas de collision possible.
export const CONTINUE_WATCHING_STORAGE_KEY = "gamestackr.continue-watching";

/** Cap d'entrées persistées — même valeur que le web (MAX_ENTRIES). */
export const CONTINUE_WATCHING_MAX_ENTRIES = 10;

/** TTL : une entrée non touchée depuis 14 jours sort de la liste. */
export const CONTINUE_WATCHING_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function isValidEntry(it: unknown): it is ContinueWatchingEntry {
  if (typeof it !== "object" || it === null) return false;
  const e = it as Partial<ContinueWatchingEntry>;
  return (
    typeof e.videoId === "number" &&
    typeof e.youtubeId === "string" &&
    typeof e.playlistId === "number" &&
    typeof e.videoTitle === "string" &&
    typeof e.videoThumbnail === "string" &&
    typeof e.videoDurationSeconds === "number" &&
    typeof e.epNum === "number" &&
    typeof e.totalEpisodes === "number" &&
    typeof e.gameSlug === "string" &&
    typeof e.gameName === "string" &&
    typeof e.creatorName === "string" &&
    typeof e.creatorSlug === "string" &&
    (typeof e.creatorAvatarUrl === "string" || e.creatorAvatarUrl === null) &&
    typeof e.progressSeconds === "number" &&
    typeof e.watchedAt === "string"
  );
}

/** Validation métier des entrées parsées : shape + TTL + dérivation de
 *  `completed`. Module-level (stabilité requise par
 *  `createPersistedListStore`). Mêmes règles que le web. */
function sanitize(parsed: unknown[]): ContinueWatchingEntry[] {
  const now = Date.now();
  return parsed
    .filter((it): it is ContinueWatchingEntry => {
      if (!isValidEntry(it)) return false;
      const ts = new Date(it.watchedAt).getTime();
      return Number.isFinite(ts) && now - ts < CONTINUE_WATCHING_TTL_MS;
    })
    .map((it) => ({
      ...it,
      // `completed` est ajouté tardivement au shape — on le dérive pour les
      // entrées anciennes qui ne l'avaient pas en storage.
      completed: it.completed ?? isCompleted(it.progressSeconds, it.videoDurationSeconds),
    }));
}

/** Store module-level : exporté pour les tests (reset d'état), la purge
 *  post-migration et les hooks lecteurs (`useWatchedVideos`,
 *  `useResumePosition`). Passer par `useLocalContinueWatching` en usage
 *  normal. */
export const useLocalContinueWatchingStore = createPersistedListStore<ContinueWatchingEntry>(
  CONTINUE_WATCHING_STORAGE_KEY,
  sanitize,
);

/** Purge mémoire + storage — appelée après une migration réussie vers le
 *  compte (le backend devient la source de vérité). Même raison que
 *  `clearLocalFavorites` : le store Zustand garde l'état en mémoire, on vide
 *  les deux pour éviter une double-source. */
export function clearLocalContinueWatching(): void {
  useLocalContinueWatchingStore.setState({ items: [] });
  AsyncStorage.removeItem(CONTINUE_WATCHING_STORAGE_KEY).catch(() => undefined);
}
