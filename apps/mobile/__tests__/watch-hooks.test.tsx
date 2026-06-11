/**
 * Hooks de suivi de lecture (mobile) :
 *   - `useContinueWatching` (src/watch/useContinueWatching.ts)
 *   - `useResumePosition`  (src/watch/useResumePosition.ts)
 *
 * Les deux consomment `@/api/queries` — on les stubbe pour piloter les données
 * sans réseau. `useAuthStore` est contrôlé via setState direct (pattern
 * auth-storage.test.ts).
 *
 * renderHook + wrapper QueryClientProvider (wrapWithProviders de test-utils).
 */

import type { ContinueWatchingEntry } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { renderHook } from "@testing-library/react-native";
import { useAuthStore } from "@/auth/store";
import { useContinueWatching } from "@/watch/useContinueWatching";
import { useResumePosition } from "@/watch/useResumePosition";
import { wrapWithProviders } from "./test-utils";

type WatchSession = components["schemas"]["WatchSession"];

// ─── Stubs des hooks api.* ────────────────────────────────────────────────────

const mockUseWatchSessionsContinue = jest.fn();
const mockUseWatchSessionsByPlaylist = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useWatchSessionsContinue: (opts: unknown) => mockUseWatchSessionsContinue(opts),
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

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Restaure l'état du store Zustand entre les tests. */
beforeEach(() => {
  useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
  mockUseWatchSessionsContinue.mockReset();
  mockUseWatchSessionsByPlaylist.mockReset();
  // Valeurs par défaut sûres.
  mockUseWatchSessionsContinue.mockReturnValue({ data: undefined, isLoading: false });
  mockUseWatchSessionsByPlaylist.mockReturnValue({ data: undefined });
});

// ─── useContinueWatching ──────────────────────────────────────────────────────

describe("useContinueWatching", () => {
  it("retourne items=[], isLoading=false pour un utilisateur anonyme (query disabled)", () => {
    useAuthStore.setState({ status: "unauthenticated" });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    expect(result.current.items).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    // La query doit être appelée avec enabled=false.
    const callOpts = mockUseWatchSessionsContinue.mock.calls[0]?.[0];
    expect(callOpts?.enabled).toBe(false);
  });

  it("retourne [] quand data est undefined (avant résolution)", () => {
    mockUseWatchSessionsContinue.mockReturnValue({
      data: undefined,
      isLoading: true,
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    expect(result.current.items).toEqual([]);
  });

  it("mappe les sessions distantes via remoteToContinueEntry", () => {
    const session = makeRemoteSession({
      id: 1,
      youtube_id: "yt-a",
      playlist_id: 5,
      ep_num: 1,
      progress_seconds: 120,
      completed: false,
    });
    mockUseWatchSessionsContinue.mockReturnValue({
      data: [session],
      isLoading: false,
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    expect(result.current.items).toHaveLength(1);
    const entry = result.current.items[0] as ContinueWatchingEntry;
    expect(entry.youtubeId).toBe("yt-a");
    expect(entry.playlistId).toBe(5);
    expect(entry.progressSeconds).toBe(120);
    expect(entry.completed).toBe(false);
  });

  it("dédoublonne par playlist : deux sessions même playlistId → une seule entry (ep le plus élevé)", () => {
    const s1 = makeRemoteSession({ id: 1, youtube_id: "yt-a", playlist_id: 5, ep_num: 1 });
    const s2 = makeRemoteSession({ id: 2, youtube_id: "yt-b", playlist_id: 5, ep_num: 3 });
    const s3 = makeRemoteSession({ id: 3, youtube_id: "yt-c", playlist_id: 9, ep_num: 1 });
    mockUseWatchSessionsContinue.mockReturnValue({
      data: [s1, s2, s3],
      isLoading: false,
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    // Playlist 5 : seul l'épisode 3 (ep_num le plus élevé) est conservé.
    expect(result.current.items).toHaveLength(2);
    const playlist5Entry = result.current.items.find(
      (i: ContinueWatchingEntry) => i.playlistId === 5,
    ) as ContinueWatchingEntry;
    expect(playlist5Entry?.youtubeId).toBe("yt-b");
  });

  it("propage isLoading=true au composant quand la query est en vol", () => {
    mockUseWatchSessionsContinue.mockReturnValue({
      data: undefined,
      isLoading: true,
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    expect(result.current.isLoading).toBe(true);
  });

  it("retourne isLoading=false pour un anonyme même si isLoading serait vrai", () => {
    useAuthStore.setState({ status: "unauthenticated" });
    mockUseWatchSessionsContinue.mockReturnValue({
      data: undefined,
      isLoading: true,
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    // isLoading = isAuthenticated && isLoading → false pour l'anonyme.
    expect(result.current.isLoading).toBe(false);
  });
});

// ─── useResumePosition ────────────────────────────────────────────────────────

describe("useResumePosition", () => {
  it("retourne 0 pour un youtubeId inconnu", () => {
    mockUseWatchSessionsByPlaylist.mockReturnValue({
      data: { results: [], count: 0, next: null, previous: null },
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5), {
      wrapper: Wrapper,
    });

    expect(result.current("inconnu")).toBe(0);
  });

  it("retourne 0 pour une session completed=true (re-visionnage depuis le début)", () => {
    const session = makeRemoteSession({
      youtube_id: "yt-done",
      playlist_id: 5,
      progress_seconds: 570,
      completed: true,
    });
    mockUseWatchSessionsByPlaylist.mockReturnValue({
      data: { results: [session], count: 1, next: null, previous: null },
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5), {
      wrapper: Wrapper,
    });

    // Vidéo terminée → resumeStartSeconds retourne 0.
    expect(result.current("yt-done")).toBe(0);
  });

  it("retourne progress_seconds pour une session en cours (completed=false)", () => {
    const session = makeRemoteSession({
      youtube_id: "yt-prog",
      playlist_id: 5,
      progress_seconds: 242,
      completed: false,
    });
    mockUseWatchSessionsByPlaylist.mockReturnValue({
      data: { results: [session], count: 1, next: null, previous: null },
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5), {
      wrapper: Wrapper,
    });

    expect(result.current("yt-prog")).toBe(242);
  });

  it("retourne 0 quand progress_seconds est null", () => {
    const session = makeRemoteSession({
      youtube_id: "yt-null",
      playlist_id: 5,
      // biome-ignore lint/suspicious/noExplicitAny: valeur null volontaire pour tester le fallback
      progress_seconds: null as any,
      completed: false,
    });
    mockUseWatchSessionsByPlaylist.mockReturnValue({
      data: { results: [session], count: 1, next: null, previous: null },
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5), {
      wrapper: Wrapper,
    });

    // resumeStartSeconds(0, false) → 0 (progress_seconds null → 0 via ?? 0).
    expect(result.current("yt-null")).toBe(0);
  });

  it("désactive la query quand playlistId est undefined", () => {
    const { Wrapper } = wrapWithProviders();
    renderHook(() => useResumePosition(undefined), { wrapper: Wrapper });

    const callOpts = mockUseWatchSessionsByPlaylist.mock.calls[0]?.[1];
    expect(callOpts?.enabled).toBe(false);
  });

  it("retourne toujours 0 pour n'importe quel youtubeId quand playlistId est undefined", () => {
    mockUseWatchSessionsByPlaylist.mockReturnValue({ data: undefined });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(undefined), {
      wrapper: Wrapper,
    });

    expect(result.current("n'importe-quoi")).toBe(0);
  });
});
