import { type ContinueWatchingEntry, isCompleted } from "./watchTracking";

export const CONTINUE_WATCHING_MAX_ENTRIES = 10;
export const CONTINUE_WATCHING_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export type WatchInput = Omit<ContinueWatchingEntry, "watchedAt" | "completed">;
type StoredEntry = WatchInput & { watchedAt: string; completed?: boolean | null };

function isValidEntry(it: unknown): it is StoredEntry {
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
    typeof e.watchedAt === "string" &&
    (e.completed == null || typeof e.completed === "boolean")
  );
}

/** Les anciennes entrées n'avaient pas de champ completed. Les épisodes
 * terminés restent disponibles pour les indicateurs des playlists. */
export function sanitizeLocalWatch(parsed: unknown[]): ContinueWatchingEntry[] {
  const now = Date.now();
  return parsed
    .filter(isValidEntry)
    .filter((entry) => now - Date.parse(entry.watchedAt) < CONTINUE_WATCHING_TTL_MS)
    .map((entry) => ({
      ...entry,
      completed: entry.completed ?? isCompleted(entry.progressSeconds, entry.videoDurationSeconds),
    }));
}

export function recordEpisode(
  current: ContinueWatchingEntry[],
  entry: WatchInput,
  watchedAt: string,
) {
  const existing = current.find((item) => item.youtubeId === entry.youtubeId);
  const progressSeconds =
    entry.progressSeconds > 0 ? entry.progressSeconds : (existing?.progressSeconds ?? 0);
  const next = {
    ...entry,
    progressSeconds,
    watchedAt,
    completed:
      existing?.completed === true || isCompleted(progressSeconds, entry.videoDurationSeconds),
  };
  return [next, ...current.filter((item) => item.youtubeId !== entry.youtubeId)].slice(
    0,
    CONTINUE_WATCHING_MAX_ENTRIES,
  );
}

/** Seule la réinitialisation explicite peut annuler une complétion.
 * Conserver la référence en cas d'absence évite une écriture du stockage. */
export function changeProgress(
  current: ContinueWatchingEntry[],
  youtubeId: string,
  progress: number | "reset",
) {
  const index = current.findIndex((item) => item.youtubeId === youtubeId);
  const entry = current[index];
  if (!entry) return current;
  const next = [...current];
  next[index] = {
    ...entry,
    progressSeconds: progress === "reset" ? 0 : progress,
    completed:
      progress !== "reset" &&
      (entry.completed || isCompleted(progress, entry.videoDurationSeconds)),
  };
  return next;
}
