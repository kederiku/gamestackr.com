/**
 * Tests du hook useWatchedVideos (apps/mobile/src/watch/useWatchedVideos.ts) —
 * état de visionnage par vidéo pour une playlist, équivalent mobile de
 * apps/web/src/watch/useWatchedVideos.ts.
 *
 * Couvre :
 *   (1) connecté : mapping des sessions backend → completed / inProgress /
 *       progressByYoutubeId (progress=0 hors map, completed exclu d'inProgress).
 *   (2) anonyme : query remote désactivée + lecture du store AsyncStorage
 *       filtrée par playlistId (entrées completed incluses).
 *   (3) playlistId undefined → collections vides, query désactivée.
 *
 * api.useWatchSessionsByPlaylist est stubé ; useAuthStore contrôlé via
 * setState (pattern watch-hooks.test.tsx).
 */

import type { ContinueWatchingEntry } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { renderHook, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@/auth/store";
import {
  CONTINUE_WATCHING_STORAGE_KEY,
  useLocalContinueWatchingStore,
} from "@/watch/localContinueWatching";
import { useWatchedVideos } from "@/watch/useWatchedVideos";

type WatchSession = components["schemas"]["WatchSession"];

// ─── Stubs ───────────────────────────────────────────────────────────────────

const mockUseWatchSessionsByPlaylist = jest.fn();
jest.mock("@/api/queries", () => ({
  api: {
    useWatchSessionsByPlaylist: (playlistId: unknown, opts: unknown) =>
      mockUseWatchSessionsByPlaylist(playlistId, opts),
  },
}));

// ─── Fixtures ────────────────────────────────────────────────────────────────

function makeRemoteSession(overrides: Partial<WatchSession> = {}): WatchSession {
  return {
    id: 1,
    video_pk: 10,
    youtube_id: "yt-a",
    playlist_id: 5,
    video_title: "Épisode 01",
    video_thumbnail: "https://img/1.jpg",
    duration_seconds: 600,
    ep_num: 1,
    total_episodes: 10,
    game_slug: "zelda",
    game_name: "Zelda",
    creator_name: "Alice",
    creator_slug: "alice",
    creator_avatar_url: "",
    progress_seconds: 120,
    completed: false,
    updated_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeLocalEntry(overrides: Partial<ContinueWatchingEntry> = {}): ContinueWatchingEntry {
  return {
    videoId: 10,
    youtubeId: "yt-local",
    playlistId: 5,
    videoTitle: "Épisode 01",
    videoThumbnail: "https://img/1.jpg",
    videoDurationSeconds: 600,
    epNum: 1,
    totalEpisodes: 10,
    gameSlug: "zelda",
    gameName: "Zelda",
    creatorName: "Alice",
    creatorSlug: "alice",
    creatorAvatarUrl: null,
    progressSeconds: 120,
    watchedAt: new Date().toISOString(),
    completed: false,
    ...overrides,
  };
}

beforeEach(async () => {
  useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
  await AsyncStorage.clear();
  useLocalContinueWatchingStore.setState({ items: [], hydrated: false });
  mockUseWatchSessionsByPlaylist.mockReset();
  mockUseWatchSessionsByPlaylist.mockReturnValue({ data: undefined });
});

// ─── (1) connecté ────────────────────────────────────────────────────────────

describe("useWatchedVideos — connecté", () => {
  it("mappe les sessions backend en completed / inProgress / progressByYoutubeId", () => {
    mockUseWatchSessionsByPlaylist.mockReturnValue({
      data: {
        results: [
          makeRemoteSession({ youtube_id: "yt-finie", progress_seconds: 590, completed: true }),
          makeRemoteSession({ youtube_id: "yt-en-cours", progress_seconds: 120 }),
          makeRemoteSession({ youtube_id: "yt-vierge", progress_seconds: 0 }),
        ],
        count: 3,
        next: null,
        previous: null,
      },
    });
    const { result } = renderHook(() => useWatchedVideos(5));

    expect(result.current.completed.has("yt-finie")).toBe(true);
    expect(result.current.inProgress.has("yt-en-cours")).toBe(true);
    // Une vidéo complétée n'est PAS « en cours ».
    expect(result.current.inProgress.has("yt-finie")).toBe(false);
    // progress=0 → pas de position de reprise.
    expect(result.current.progressByYoutubeId.has("yt-vierge")).toBe(false);
    // La position est exposée pour les completed AUSSI (revisionnage).
    expect(result.current.progressByYoutubeId.get("yt-finie")).toBe(590);
    expect(result.current.progressByYoutubeId.get("yt-en-cours")).toBe(120);
  });

  it("active la query remote (enabled=true) avec le bon playlistId", () => {
    renderHook(() => useWatchedVideos(5));

    expect(mockUseWatchSessionsByPlaylist).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ enabled: true }),
    );
  });
});

// ─── (2) anonyme ─────────────────────────────────────────────────────────────

describe("useWatchedVideos — anonyme", () => {
  beforeEach(() => {
    useAuthStore.setState({ status: "unauthenticated" });
  });

  it("désactive la query remote et lit le store local filtré par playlistId", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([
        makeLocalEntry({
          youtubeId: "yt-finie",
          playlistId: 5,
          progressSeconds: 590,
          completed: true,
        }),
        makeLocalEntry({ youtubeId: "yt-en-cours", playlistId: 5, progressSeconds: 120 }),
        makeLocalEntry({ youtubeId: "yt-autre-playlist", playlistId: 9, progressSeconds: 60 }),
      ]),
    );
    const { result } = renderHook(() => useWatchedVideos(5));

    const callOpts = mockUseWatchSessionsByPlaylist.mock.calls[0]?.[1];
    expect(callOpts?.enabled).toBe(false);

    await waitFor(() => expect(result.current.completed.has("yt-finie")).toBe(true));
    expect(result.current.inProgress.has("yt-en-cours")).toBe(true);
    expect(result.current.progressByYoutubeId.get("yt-finie")).toBe(590);
    expect(result.current.progressByYoutubeId.get("yt-en-cours")).toBe(120);
    // L'entrée d'une autre playlist est ignorée.
    expect(result.current.progressByYoutubeId.has("yt-autre-playlist")).toBe(false);
  });

  it("storage vide : collections vides", async () => {
    const { result } = renderHook(() => useWatchedVideos(5));

    await waitFor(() => expect(useLocalContinueWatchingStore.getState().hydrated).toBe(true));
    expect(result.current.completed.size).toBe(0);
    expect(result.current.inProgress.size).toBe(0);
    expect(result.current.progressByYoutubeId.size).toBe(0);
  });
});

// ─── (3) playlistId undefined ────────────────────────────────────────────────

describe("useWatchedVideos — playlistId undefined", () => {
  it("retourne des collections vides et désactive la query", () => {
    const { result } = renderHook(() => useWatchedVideos(undefined));

    const callOpts = mockUseWatchSessionsByPlaylist.mock.calls[0]?.[1];
    expect(callOpts?.enabled).toBe(false);

    expect(result.current.completed.size).toBe(0);
    expect(result.current.inProgress.size).toBe(0);
    expect(result.current.progressByYoutubeId.size).toBe(0);
  });
});
