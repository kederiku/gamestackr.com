import type { FavoriteTarget } from "./types";

// Même plafond que WatchSessionBulkItemSerializer. Un seul dépassement
// ferait rejeter toutes les sessions valides du lot.
const MAX_PROGRESS_SECONDS = 86_400;

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** Les anciens instantanés ne contiennent pas forcément tous les champs de
 * présentation. Seules les références nécessaires à l'import sont requises. */
export function favoriteMigrationPayload(entries: unknown[]): FavoriteTarget[] {
  const targets: FavoriteTarget[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || !("type" in entry) || !("targetId" in entry)) {
      continue;
    }
    const { type, targetId } = entry;
    if ((type === "game" || type === "video") && isId(targetId)) {
      targets.push({ type, id: targetId });
    }
  }
  return targets;
}

export function watchMigrationPayload(entries: unknown[]) {
  const sessions: { video_id: number; progress_seconds: number }[] = [];
  for (const entry of entries) {
    if (
      !entry ||
      typeof entry !== "object" ||
      !("videoId" in entry) ||
      !("progressSeconds" in entry)
    ) {
      continue;
    }
    const { videoId, progressSeconds } = entry;
    if (
      isId(videoId) &&
      typeof progressSeconds === "number" &&
      Number.isFinite(progressSeconds) &&
      progressSeconds >= 0 &&
      progressSeconds <= MAX_PROGRESS_SECONDS
    ) {
      sessions.push({ video_id: videoId, progress_seconds: progressSeconds });
    }
  }
  return sessions;
}
