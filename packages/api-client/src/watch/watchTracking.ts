/**
 * Constantes + helpers PURS de suivi de lecture, partagés web ↔ mobile.
 *
 * WHY : l'instrumentation du player (web `useYouTubePlayer`, mobile
 *   `PlayerYoutube`) et la section « Continuer à regarder » avaient ces seuils
 *   et ce mapping dupliqués inline de chaque côté → risque de divergence
 *   silencieuse (un seuil de complétion différent entre web et mobile). Source
 *   de vérité unique ici. Aucune dépendance React / DOM / RN → testable seul et
 *   importable des deux plateformes.
 */

import type { components } from "@gamestackr/api-types";

/** Cadence du poll de `getCurrentTime` pendant la lecture (ms). 5 s = bon
 *  compromis fréquence/coût. Le throttle effectif est piloté par
 *  `MIN_FLUSH_DELTA_SECONDS` côté caller. */
export const PROGRESS_POLL_MS = 5000;

/** Seuil de lecture (s) sous lequel AUCUNE progression n'est propagée — évite
 *  de polluer l'historique avec des survols < 15 s. Basé sur la position
 *  courante, donc une reprise via `seekTo(5:32)` est trackée immédiatement. */
export const TRACKING_THRESHOLD_SECONDS = 15;

/** Delta minimum (s) entre 2 flushes propagés. Le flush forcé (pause / fin /
 *  app en arrière-plan / unmount) outrepasse ce delta pour capturer la position
 *  exacte du moment. */
export const MIN_FLUSH_DELTA_SECONDS = 15;

/** Seuil de complétion, aligné backend (`watch_history.models.COMPLETION_THRESHOLD`). */
export const COMPLETION_THRESHOLD = 0.95;

/** `true` quand la position atteint le seuil de complétion. */
export function isCompleted(progressSeconds: number, durationSeconds: number): boolean {
  if (durationSeconds <= 0) return false;
  return progressSeconds / durationSeconds >= COMPLETION_THRESHOLD;
}

/** Position de départ (s) pour reprendre une vidéo à partir de sa progression
 *  sauvée. EXCEPTION : une vidéo DÉJÀ TERMINÉE repart de 0 (re-visionnage).
 *  Sinon on reprendrait à ~95% → la vidéo atteindrait la fin en ~1 s →
 *  `ENDED` → auto-advance immédiat, rendant impossible de revoir une vidéo
 *  terminée. Règle partagée web (route lecteur) ↔ mobile (`useResumePosition`). */
export function resumeStartSeconds(progressSeconds: number, completed: boolean): number {
  return completed ? 0 : progressSeconds;
}

/** Label épisode canonique « EP 04 » (numéro zéro-paddé à 2 chiffres) —
 *  partagé web (ContinueWatching, HistoryRow) ↔ mobile (HomeContinueRow). */
export function formatEpisodeLabel(epNum: number): string {
  return `EP ${String(epNum).padStart(2, "0")}`;
}

/** Décide si une position doit être propagée : au-dessus du seuil de tracking
 *  ET (forcée OU delta suffisant depuis le dernier flush propagé). */
export function shouldFlush(
  currentSeconds: number,
  lastFlushedSeconds: number,
  options: { force?: boolean } = {},
): boolean {
  if (!Number.isFinite(currentSeconds) || currentSeconds < TRACKING_THRESHOLD_SECONDS) {
    return false;
  }
  if (options.force) return true;
  return Math.abs(currentSeconds - lastFlushedSeconds) >= MIN_FLUSH_DELTA_SECONDS;
}

export type RemoteWatchSession = components["schemas"]["WatchSession"];

/** Snapshot d'un épisode visionné — surface UI unifiée (remote API + local
 *  anonyme). Le composant « Continuer à regarder » consomme la même shape des
 *  deux côtés pour éviter un branchement UI. */
export interface ContinueWatchingEntry {
  /** Id Django de la `Video` (FK PK) — requis pour les endpoints `video_id`. */
  videoId: number;
  /** YouTube video id — clé naturelle de dédup. */
  youtubeId: string;
  playlistId: number;
  videoTitle: string;
  videoThumbnail: string;
  videoDurationSeconds: number;
  /** Index 1-based dans la playlist (« EP 04 »). */
  epNum: number;
  totalEpisodes: number;
  gameSlug: string;
  gameName: string;
  creatorName: string;
  creatorSlug: string;
  creatorAvatarUrl: string | null;
  /** Position de lecture (s). 0 = jamais commencée. */
  progressSeconds: number;
  /** ISO du dernier visionnage — tri DESC + filtre TTL. */
  watchedAt: string;
  /** `progress >= duration * COMPLETION_THRESHOLD`. Serveur pour le remote,
   *  client (lazy) pour le local. */
  completed: boolean;
  /** Id backend — présent uniquement pour les entrées remote (DELETE par id). */
  serverId?: number;
}

/** Convertit une `WatchSession` (API) en `ContinueWatchingEntry`. Les champs
 *  aplatis viennent du serializer enrichi (cf. `watch_history/serializers.py`).
 *  `video_pk` est exposé spécifiquement pour `useUpsertWatchSession` (POST
 *  `video_id`) sans devoir re-fetcher la playlist. */
export function remoteToContinueEntry(s: RemoteWatchSession): ContinueWatchingEntry {
  return {
    serverId: s.id,
    videoId: s.video_pk,
    youtubeId: s.youtube_id,
    playlistId: s.playlist_id,
    videoTitle: s.video_title,
    videoThumbnail: s.video_thumbnail,
    videoDurationSeconds: s.duration_seconds,
    epNum: s.ep_num,
    totalEpisodes: s.total_episodes,
    gameSlug: s.game_slug,
    gameName: s.game_name,
    creatorName: s.creator_name,
    creatorSlug: s.creator_slug,
    creatorAvatarUrl: s.creator_avatar_url || null,
    progressSeconds: s.progress_seconds ?? 0,
    watchedAt: s.updated_at,
    completed: s.completed,
  };
}

/** Dédoublonne par `playlistId` en gardant l'épisode au `epNum` le plus élevé,
 *  EN PRÉSERVANT l'ordre d'origine (`-watchedAt`). Pattern Netflix : une seule
 *  card par série sur « Continuer à regarder » (la dernière vidéo touchée). */
export function dedupeByPlaylist(items: ContinueWatchingEntry[]): ContinueWatchingEntry[] {
  const bestByPlaylist = new Map<number, ContinueWatchingEntry>();
  for (const it of items) {
    const existing = bestByPlaylist.get(it.playlistId);
    if (!existing || it.epNum > existing.epNum) bestByPlaylist.set(it.playlistId, it);
  }
  return items.filter((it) => bestByPlaylist.get(it.playlistId) === it);
}
