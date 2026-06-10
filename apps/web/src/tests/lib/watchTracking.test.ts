/**
 * Helpers PURS de suivi de lecture, partagés web ↔ mobile (`@gamestackr/api-client`
 * → watch/watchTracking). Source de vérité unique des seuils + du mapping
 * `WatchSession` → `ContinueWatchingEntry` consommée par l'instrumentation des
 * deux players ET la row « Continuer à regarder ». On verrouille ici la logique
 * de throttle, de complétion, de mapping et de dédoublonnage — un seuil qui
 * divergerait entre plateformes serait un bug silencieux.
 */

import {
  COMPLETION_THRESHOLD,
  type ContinueWatchingEntry,
  dedupeByPlaylist,
  formatEpisodeLabel,
  isCompleted,
  MIN_FLUSH_DELTA_SECONDS,
  type RemoteWatchSession,
  remoteToContinueEntry,
  resumeStartSeconds,
  shouldFlush,
  TRACKING_THRESHOLD_SECONDS,
} from "@gamestackr/api-client";
import { describe, expect, it } from "vitest";

describe("resumeStartSeconds", () => {
  it("reprend à la position sauvée pour une vidéo non terminée", () => {
    expect(resumeStartSeconds(332, false)).toBe(332);
  });

  it("repart de 0 pour une vidéo terminée (anti `ENDED` immédiat au seek ~95%)", () => {
    expect(resumeStartSeconds(570, true)).toBe(0);
  });

  it("retourne 0 pour une vidéo jamais commencée", () => {
    expect(resumeStartSeconds(0, false)).toBe(0);
  });
});

describe("formatEpisodeLabel", () => {
  it("zéro-padde les numéros à 1 chiffre (canonique « EP 04 »)", () => {
    expect(formatEpisodeLabel(4)).toBe("EP 04");
  });

  it("laisse intacts les numéros à 2 chiffres et plus", () => {
    expect(formatEpisodeLabel(12)).toBe("EP 12");
    expect(formatEpisodeLabel(112)).toBe("EP 112");
  });
});

describe("isCompleted", () => {
  it("est false sous le seuil de complétion", () => {
    expect(isCompleted(90, 100)).toBe(false);
  });

  it("est true au seuil exact", () => {
    expect(isCompleted(COMPLETION_THRESHOLD * 100, 100)).toBe(true);
  });

  it("est true au-dessus du seuil", () => {
    expect(isCompleted(99, 100)).toBe(true);
  });

  it("est false si la durée est nulle ou négative (évite la division par zéro)", () => {
    expect(isCompleted(50, 0)).toBe(false);
    expect(isCompleted(50, -10)).toBe(false);
  });
});

describe("shouldFlush", () => {
  it("refuse toute position sous le seuil de tracking (anti-pollution < 15 s)", () => {
    expect(shouldFlush(TRACKING_THRESHOLD_SECONDS - 1, 0)).toBe(false);
    expect(shouldFlush(TRACKING_THRESHOLD_SECONDS - 1, 0, { force: true })).toBe(false);
  });

  it("accepte un flush forcé dès que le seuil de tracking est atteint", () => {
    expect(shouldFlush(TRACKING_THRESHOLD_SECONDS, 0, { force: true })).toBe(true);
  });

  it("ne propage pas tant que le delta depuis le dernier flush est insuffisant", () => {
    const last = 30;
    expect(shouldFlush(last + MIN_FLUSH_DELTA_SECONDS - 1, last)).toBe(false);
  });

  it("propage quand le delta atteint le minimum", () => {
    const last = 30;
    expect(shouldFlush(last + MIN_FLUSH_DELTA_SECONDS, last)).toBe(true);
  });

  it("propage un recul (seek arrière) au-delà du delta — abs()", () => {
    expect(shouldFlush(30, 60)).toBe(true);
  });

  it("le flush forcé outrepasse le delta insuffisant", () => {
    expect(shouldFlush(31, 30, { force: true })).toBe(true);
  });

  it("rejette une position non finie (NaN/Infinity)", () => {
    expect(shouldFlush(Number.NaN, 0, { force: true })).toBe(false);
    expect(shouldFlush(Number.POSITIVE_INFINITY, 0, { force: true })).toBe(false);
  });
});

/** Fabrique une `WatchSession` (API) minimale pour les tests de mapping. */
function makeSession(overrides: Partial<RemoteWatchSession> = {}): RemoteWatchSession {
  return {
    id: 1,
    video_pk: 10,
    youtube_id: "yt-abc",
    playlist_id: 100,
    video_title: "Épisode 1",
    video_thumbnail: "https://img/abc.jpg",
    duration_seconds: 600,
    ep_num: 1,
    total_episodes: 12,
    game_slug: "zelda",
    game_name: "Zelda",
    creator_name: "Alice",
    creator_slug: "alice",
    creator_avatar_url: "https://img/alice.jpg",
    progress_seconds: 120,
    completed: false,
    updated_at: "2026-06-01T10:00:00Z",
    ...overrides,
  } as RemoteWatchSession;
}

describe("remoteToContinueEntry", () => {
  it("mappe une session API vers la shape UI partagée", () => {
    const entry = remoteToContinueEntry(makeSession());
    expect(entry).toMatchObject({
      serverId: 1,
      videoId: 10,
      youtubeId: "yt-abc",
      playlistId: 100,
      videoTitle: "Épisode 1",
      videoThumbnail: "https://img/abc.jpg",
      videoDurationSeconds: 600,
      epNum: 1,
      totalEpisodes: 12,
      gameSlug: "zelda",
      gameName: "Zelda",
      creatorName: "Alice",
      creatorSlug: "alice",
      creatorAvatarUrl: "https://img/alice.jpg",
      progressSeconds: 120,
      watchedAt: "2026-06-01T10:00:00Z",
      completed: false,
    });
  });

  it("coerce un avatar vide en null", () => {
    expect(
      remoteToContinueEntry(makeSession({ creator_avatar_url: "" })).creatorAvatarUrl,
    ).toBeNull();
  });

  it("retombe à 0 quand progress_seconds est nul", () => {
    // L'API peut renvoyer progress_seconds null pour une session jamais avancée.
    const entry = remoteToContinueEntry(
      makeSession({ progress_seconds: null as unknown as number }),
    );
    expect(entry.progressSeconds).toBe(0);
  });
});

describe("dedupeByPlaylist", () => {
  const base: ContinueWatchingEntry = remoteToContinueEntry(makeSession());

  it("garde l'épisode au epNum le plus élevé par playlist (pattern Netflix)", () => {
    const items: ContinueWatchingEntry[] = [
      { ...base, playlistId: 1, epNum: 1, youtubeId: "a" },
      { ...base, playlistId: 1, epNum: 4, youtubeId: "b" },
      { ...base, playlistId: 2, epNum: 2, youtubeId: "c" },
    ];
    const result = dedupeByPlaylist(items);
    expect(result).toHaveLength(2);
    expect(result.find((r) => r.playlistId === 1)?.youtubeId).toBe("b");
    expect(result.find((r) => r.playlistId === 2)?.youtubeId).toBe("c");
  });

  it("préserve l'ordre d'origine (tri -watchedAt déjà appliqué côté serveur)", () => {
    const items: ContinueWatchingEntry[] = [
      { ...base, playlistId: 2, epNum: 5, youtubeId: "x" },
      { ...base, playlistId: 1, epNum: 3, youtubeId: "y" },
    ];
    const result = dedupeByPlaylist(items);
    expect(result.map((r) => r.youtubeId)).toEqual(["x", "y"]);
  });

  it("retourne une liste vide pour une entrée vide", () => {
    expect(dedupeByPlaylist([])).toEqual([]);
  });
});
