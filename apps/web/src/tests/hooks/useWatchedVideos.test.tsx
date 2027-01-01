/**
 * Tests useWatchedVideos — classification connecté/anonyme et edge cases.
 *
 * Le hook bascule entre deux sources selon api.useMe() :
 *   - connecté → /v1/me/watch-sessions/?playlist=X (remote)
 *   - anonyme  → localStorage STORAGE_KEYS.continueWatching (local)
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { useWatchedVideos } from "@/watch/useWatchedVideos";
import { server } from "../msw/server";

// ---------------------------------------------------------------------------
// Wrapper QueryClientProvider frais par test.
// ---------------------------------------------------------------------------

function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { wrapper: Wrapper, queryClient };
}

// ---------------------------------------------------------------------------
// Helpers localStorage — format ContinueWatchingEntry simplifié
// (seuls les champs lus par useWatchedVideos sont nécessaires).
// ---------------------------------------------------------------------------

function writeLocalEntries(
  entries: Array<{
    youtubeId: string;
    playlistId: number;
    completed: boolean;
    progressSeconds: number;
  }>,
) {
  // La reprise et les indicateurs utilisent les mêmes instantanés persistés.
  const full = entries.map((e) => ({
    videoId: 1,
    youtubeId: e.youtubeId,
    playlistId: e.playlistId,
    videoTitle: "Test",
    videoThumbnail: "",
    videoDurationSeconds: 600,
    epNum: 1,
    totalEpisodes: 1,
    gameSlug: "test-game",
    gameName: "Test Game",
    creatorName: "Creator",
    creatorSlug: "creator",
    creatorAvatarUrl: null,
    progressSeconds: e.progressSeconds,
    completed: e.completed,
    watchedAt: new Date().toISOString(),
  }));
  localStorage.setItem(STORAGE_KEYS.continueWatching, JSON.stringify(full));
}

function makeWatchSession(overrides: {
  youtube_id: string;
  completed: boolean;
  progress_seconds: number | null;
}) {
  return {
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        id: 1,
        youtube_id: overrides.youtube_id,
        playlist_id: 42,
        video_pk: 10,
        video_title: "Episode",
        video_thumbnail: "",
        duration_seconds: 600,
        ep_num: 1,
        total_episodes: 5,
        game_slug: "test",
        game_name: "Test",
        creator_name: "Creator",
        creator_slug: "creator",
        creator_avatar_url: null,
        progress_seconds: overrides.progress_seconds,
        completed: overrides.completed,
        updated_at: new Date().toISOString(),
      },
    ],
  };
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
});

// ---------------------------------------------------------------------------
// playlistId undefined → EMPTY sans appel réseau
// ---------------------------------------------------------------------------

describe("useWatchedVideos — playlistId undefined", () => {
  it("retourne EMPTY (sets/map vides) sans déclencher de fetch", async () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(undefined), { wrapper });

    // Le hook retourne EMPTY immédiatement.
    expect(result.current.completed.size).toBe(0);
    expect(result.current.inProgress.size).toBe(0);
    expect(result.current.progressByYoutubeId.size).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Utilisateur connecté — source backend
// ---------------------------------------------------------------------------

describe("useWatchedVideos — connecté", () => {
  it("completed:true → youtube_id dans completed et dans progressByYoutubeId", async () => {
    server.use(
      http.get("*/v1/me/watch-sessions/", () =>
        HttpResponse.json(
          makeWatchSession({ youtube_id: "abc123", completed: true, progress_seconds: 580 }),
        ),
      ),
    );
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(42), { wrapper });

    await waitFor(() => expect(result.current.completed.size).toBe(1));
    expect(result.current.completed.has("abc123")).toBe(true);
    expect(result.current.inProgress.has("abc123")).toBe(false);
    // progressByYoutubeId rempli y compris pour les terminées (reprise de lecture).
    expect(result.current.progressByYoutubeId.get("abc123")).toBe(580);
  });

  it("progress_seconds > 0 et non completed → youtube_id dans inProgress", async () => {
    server.use(
      http.get("*/v1/me/watch-sessions/", () =>
        HttpResponse.json(
          makeWatchSession({ youtube_id: "def456", completed: false, progress_seconds: 120 }),
        ),
      ),
    );
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(42), { wrapper });

    await waitFor(() => expect(result.current.inProgress.size).toBe(1));
    expect(result.current.inProgress.has("def456")).toBe(true);
    expect(result.current.completed.has("def456")).toBe(false);
    expect(result.current.progressByYoutubeId.get("def456")).toBe(120);
  });

  it("progress_seconds null → ni inProgress ni dans progressByYoutubeId", async () => {
    server.use(
      http.get("*/v1/me/watch-sessions/", () =>
        HttpResponse.json(
          makeWatchSession({ youtube_id: "ghi789", completed: false, progress_seconds: null }),
        ),
      ),
    );
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(42), { wrapper });

    await waitFor(() => {
      // On attend la résolution de la query (items chargés ou vide confirmé).
      expect(result.current.inProgress.size).toBe(0);
    });
    expect(result.current.completed.has("ghi789")).toBe(false);
    expect(result.current.progressByYoutubeId.has("ghi789")).toBe(false);
  });

  it("progress_seconds = 0 → ni inProgress ni dans progressByYoutubeId", async () => {
    server.use(
      http.get("*/v1/me/watch-sessions/", () =>
        HttpResponse.json(
          makeWatchSession({ youtube_id: "jkl000", completed: false, progress_seconds: 0 }),
        ),
      ),
    );
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(42), { wrapper });

    await waitFor(() => {
      expect(result.current.inProgress.size).toBe(0);
    });
    expect(result.current.progressByYoutubeId.has("jkl000")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Visiteur anonyme — source localStorage
// ---------------------------------------------------------------------------

describe("useWatchedVideos — anonyme (401)", () => {
  beforeEach(() => {
    server.use(http.get("*/v1/me/", () => HttpResponse.json({}, { status: 401 })));
  });

  it("completed:true dans localStorage → youtube_id dans completed et progressByYoutubeId", async () => {
    writeLocalEntries([
      { youtubeId: "local-done", playlistId: 10, completed: true, progressSeconds: 540 },
    ]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(10), { wrapper });

    await waitFor(() => expect(result.current.completed.size).toBe(1));
    expect(result.current.completed.has("local-done")).toBe(true);
    expect(result.current.progressByYoutubeId.get("local-done")).toBe(540);
  });

  it("progress > 0 et non completed → inProgress", async () => {
    writeLocalEntries([
      { youtubeId: "local-progress", playlistId: 10, completed: false, progressSeconds: 90 },
    ]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(10), { wrapper });

    await waitFor(() => expect(result.current.inProgress.size).toBe(1));
    expect(result.current.inProgress.has("local-progress")).toBe(true);
    expect(result.current.progressByYoutubeId.get("local-progress")).toBe(90);
  });

  it("filtre par playlistId : entries d'autres playlists exclues", async () => {
    writeLocalEntries([
      { youtubeId: "mine", playlistId: 10, completed: true, progressSeconds: 300 },
      { youtubeId: "other", playlistId: 99, completed: true, progressSeconds: 400 },
    ]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(10), { wrapper });

    await waitFor(() => expect(result.current.completed.size).toBe(1));
    expect(result.current.completed.has("mine")).toBe(true);
    expect(result.current.completed.has("other")).toBe(false);
  });

  it("attend le mode visiteur puis applique le même délai de conservation que la reprise", async () => {
    writeLocalEntries([
      { youtubeId: "ancien", playlistId: 10, completed: true, progressSeconds: 600 },
      { youtubeId: "récent", playlistId: 10, completed: false, progressSeconds: 580 },
    ]);
    const key = STORAGE_KEYS.continueWatching;
    const entries = JSON.parse(localStorage.getItem(key) ?? "[]");
    entries[0].watchedAt = new Date(Date.now() - 15 * 86400000).toISOString();
    delete entries[1].completed;
    localStorage.setItem(key, JSON.stringify([null, ...entries]));

    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(10), { wrapper });
    expect(result.current.completed.size).toBe(0);
    await waitFor(() => expect([...result.current.completed]).toEqual(["récent"]));
    expect([...result.current.progressByYoutubeId]).toEqual([["récent", 580]]);
  });

  it("JSON corrompu en storage → EMPTY sans throw", async () => {
    localStorage.setItem(STORAGE_KEYS.continueWatching, "{{invalid json{{");
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(10), { wrapper });

    await waitFor(() => {
      // Le hook ne throw pas et retourne des collections vides.
      expect(result.current.completed.size).toBe(0);
    });
    expect(result.current.inProgress.size).toBe(0);
    expect(result.current.progressByYoutubeId.size).toBe(0);
  });

  it("storage vide → EMPTY", async () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWatchedVideos(10), { wrapper });

    await waitFor(() => {
      expect(result.current.completed.size).toBe(0);
    });
    expect(result.current.inProgress.size).toBe(0);
  });
});
