/**
 * Hooks de suivi de lecture (mobile) :
 *   - `useContinueWatching` (src/watch/useContinueWatching.ts) — hook UNIFIÉ,
 *     bascule AsyncStorage (anonyme) ↔ API (connecté), surface
 *     add/remove/updateProgress/reset/clear identique au web.
 *   - `useResumePosition`  (src/watch/useResumePosition.ts) — remote pour le
 *     connecté, fallback AsyncStorage pour l'anonyme.
 *
 * Les hooks api.* sont stubbés pour piloter les données sans réseau (et
 * asserter le routage des mutations) ; `useAuthStore` est contrôlé via
 * setState direct (pattern auth-storage.test.ts) ; AsyncStorage est le mock
 * stateful global (jest.setup.ts). Le path local pur (TTL, cap, completed
 * jamais redescendu) est couvert par local-continue-watching.test.tsx.
 *
 * renderHook + wrapper QueryClientProvider (wrapWithProviders de test-utils).
 */

import type { ContinueWatchingEntry } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useAuthStore } from "@/auth/store";
import {
  CONTINUE_WATCHING_STORAGE_KEY,
  useLocalContinueWatchingStore,
} from "@/watch/localContinueWatching";
import { useContinueWatching } from "@/watch/useContinueWatching";
import { useResumePosition } from "@/watch/useResumePosition";
import { wrapWithProviders } from "./test-utils";

type WatchSession = components["schemas"]["WatchSession"];

// ─── Stubs des hooks api.* ────────────────────────────────────────────────────

const mockUseWatchSessionsContinue = jest.fn();
const mockUseWatchSessionsByPlaylist = jest.fn();
const mockUpsertMutate = jest.fn();
const mockDeleteMutate = jest.fn();
const mockResetMutate = jest.fn();
const mockClearAllMutate = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useWatchSessionsContinue: (opts: unknown) => mockUseWatchSessionsContinue(opts),
    useWatchSessionsByPlaylist: (playlistId: unknown, opts: unknown) =>
      mockUseWatchSessionsByPlaylist(playlistId, opts),
    useUpsertWatchSession: () => ({ mutate: mockUpsertMutate }),
    useDeleteWatchSession: () => ({ mutate: mockDeleteMutate }),
    useResetWatchSession: () => ({ mutate: mockResetMutate }),
    useClearAllWatchSessions: () => ({ mutate: mockClearAllMutate }),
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

/** Snapshot d'ajout (le hook pose watchedAt/completed lui-même). */
function makeAddPayload(
  overrides: Partial<ContinueWatchingEntry> = {},
): Omit<ContinueWatchingEntry, "watchedAt" | "completed"> {
  const { watchedAt: _w, completed: _c, ...payload } = makeLocalEntry(overrides);
  return payload;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Restaure l'état des stores Zustand entre les tests. */
beforeEach(async () => {
  useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
  await AsyncStorage.clear();
  useLocalContinueWatchingStore.setState({ items: [], hydrated: false });
  mockUseWatchSessionsContinue.mockReset();
  mockUseWatchSessionsByPlaylist.mockReset();
  mockUpsertMutate.mockReset();
  mockDeleteMutate.mockReset();
  mockResetMutate.mockReset();
  mockClearAllMutate.mockReset();
  // Valeurs par défaut sûres.
  mockUseWatchSessionsContinue.mockReturnValue({ data: undefined, isLoading: false });
  mockUseWatchSessionsByPlaylist.mockReturnValue({ data: undefined });
});

// ─── useContinueWatching — path connecté (inchangé) ──────────────────────────

describe("useContinueWatching — connecté", () => {
  // La source locale reste montée en parallèle. Terminer son hydratation
  // avant les assertions synchrones sur la réponse distante.
  beforeEach(async () => {
    await useLocalContinueWatchingStore.getState().hydrate();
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

  it("add / updateProgress → POST upsert avec video_id + position arrondie", () => {
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    act(() => result.current.add(makeAddPayload({ videoId: 42, progressSeconds: 33.7 })));
    expect(mockUpsertMutate).toHaveBeenCalledWith({ video_id: 42, progress_seconds: 33 });

    act(() => result.current.updateProgress(42, "yt-a", 61.9));
    expect(mockUpsertMutate).toHaveBeenLastCalledWith({ video_id: 42, progress_seconds: 61 });
  });

  it("conserve les fonctions d’écriture entre deux réponses du serveur", () => {
    const { Wrapper } = wrapWithProviders();
    const { result, rerender } = renderHook(() => useContinueWatching(), { wrapper: Wrapper });
    const { add, updateProgress } = result.current;
    mockUseWatchSessionsContinue.mockReturnValue({
      data: [makeRemoteSession({ id: 8, youtube_id: "autre" })],
      isLoading: false,
    });
    rerender({});
    expect(result.current.add).toBe(add);
    expect(result.current.updateProgress).toBe(updateProgress);
    act(() => result.current.updateProgress(42, "hors-liste", 61.9));
    expect(mockUpsertMutate).toHaveBeenCalledWith({ video_id: 42, progress_seconds: 61 });
  });

  it("remove / reset ciblent le serverId de l'entrée ; clear → purge atomique", () => {
    const session = makeRemoteSession({ id: 77, youtube_id: "yt-a" });
    mockUseWatchSessionsContinue.mockReturnValue({ data: [session], isLoading: false });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    act(() => result.current.remove("yt-a"));
    expect(mockDeleteMutate).toHaveBeenCalledWith(77);

    act(() => result.current.reset("yt-a"));
    expect(mockResetMutate).toHaveBeenCalledWith(77);

    act(() => result.current.clear());
    expect(mockClearAllMutate).toHaveBeenCalledTimes(1);

    // youtubeId inconnu → aucun appel supplémentaire.
    act(() => result.current.remove("yt-inconnu"));
    act(() => result.current.reset("yt-inconnu"));
    expect(mockDeleteMutate).toHaveBeenCalledTimes(1);
    expect(mockResetMutate).toHaveBeenCalledTimes(1);
  });
});

// ─── useContinueWatching — path anonyme (AsyncStorage) ───────────────────────

describe("useContinueWatching — anonyme", () => {
  beforeEach(() => {
    useAuthStore.setState({ status: "unauthenticated" });
  });

  it("désactive la query remote (enabled=false) et lit le storage local", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([makeLocalEntry({ youtubeId: "yt-local" })]),
    );
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    // La query remote doit être appelée avec enabled=false (pas de 401).
    const callOpts = mockUseWatchSessionsContinue.mock.calls[0]?.[0];
    expect(callOpts?.enabled).toBe(false);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-local"]);
  });

  it("storage vide : items=[], isLoading=false après hydratation", async () => {
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items).toEqual([]);
  });

  it("add / updateProgress écrivent en local — AUCUNE mutation réseau", async () => {
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.add(makeAddPayload({ youtubeId: "yt-local", progressSeconds: 30 })));
    act(() => result.current.updateProgress(10, "yt-local", 60));

    expect(result.current.items[0]?.youtubeId).toBe("yt-local");
    expect(result.current.items[0]?.progressSeconds).toBe(60);
    await waitFor(async () => {
      const raw = await AsyncStorage.getItem(CONTINUE_WATCHING_STORAGE_KEY);
      expect(JSON.parse(raw ?? "[]")).toHaveLength(1);
    });

    // Zéro réseau : aucun POST upsert, aucun DELETE.
    expect(mockUpsertMutate).not.toHaveBeenCalled();
    expect(mockDeleteMutate).not.toHaveBeenCalled();
    expect(mockResetMutate).not.toHaveBeenCalled();
    expect(mockClearAllMutate).not.toHaveBeenCalled();
  });

  it("dédoublonne par playlist côté local aussi (épisode le plus avancé)", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([
        makeLocalEntry({ youtubeId: "yt-ep1", playlistId: 5, epNum: 1 }),
        makeLocalEntry({ youtubeId: "yt-ep3", playlistId: 5, epNum: 3 }),
        makeLocalEntry({ youtubeId: "yt-autre", playlistId: 9, epNum: 1 }),
      ]),
    );
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items).toHaveLength(2);
    expect(
      result.current.items.find((it: ContinueWatchingEntry) => it.playlistId === 5)?.youtubeId,
    ).toBe("yt-ep3");
  });

  it("bascule au login : la source passe du storage local aux sessions backend", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([makeLocalEntry({ youtubeId: "yt-local" })]),
    );
    mockUseWatchSessionsContinue.mockReturnValue({
      data: [makeRemoteSession({ youtube_id: "yt-remote" })],
      isLoading: false,
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useContinueWatching(), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-local"]);

    // Login → la même surface lit désormais le backend.
    act(() => useAuthStore.setState({ status: "authenticated" }));

    await waitFor(() =>
      expect(result.current.items.map((it) => it.youtubeId)).toEqual(["yt-remote"]),
    );
  });
});

// ─── useResumePosition ────────────────────────────────────────────────────────

describe("useResumePosition — connecté", () => {
  it("retourne 0 pour un youtubeId inconnu", () => {
    mockUseWatchSessionsByPlaylist.mockReturnValue({
      data: { results: [], count: 0, next: null, previous: null },
    });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5, "inconnu"), {
      wrapper: Wrapper,
    });

    expect(result.current.startSeconds).toBe(0);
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
    const { result } = renderHook(() => useResumePosition(5, "yt-done"), {
      wrapper: Wrapper,
    });

    // Vidéo terminée → resumeStartSeconds retourne 0.
    expect(result.current.startSeconds).toBe(0);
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
    const { result } = renderHook(() => useResumePosition(5, "yt-prog"), {
      wrapper: Wrapper,
    });

    expect(result.current.startSeconds).toBe(242);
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
    const { result } = renderHook(() => useResumePosition(5, "yt-null"), {
      wrapper: Wrapper,
    });

    // resumeStartSeconds(0, false) → 0 (progress_seconds null → 0 via ?? 0).
    expect(result.current.startSeconds).toBe(0);
  });

  it("désactive la query quand playlistId est undefined", () => {
    const { Wrapper } = wrapWithProviders();
    renderHook(() => useResumePosition(undefined, "yt-unknown"), { wrapper: Wrapper });

    const callOpts = mockUseWatchSessionsByPlaylist.mock.calls[0]?.[1];
    expect(callOpts?.enabled).toBe(false);
  });

  it("retourne toujours 0 pour n'importe quel youtubeId quand playlistId est undefined", () => {
    mockUseWatchSessionsByPlaylist.mockReturnValue({ data: undefined });
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(undefined, "n'importe-quoi"), {
      wrapper: Wrapper,
    });

    expect(result.current.startSeconds).toBe(0);
  });
});

describe("useResumePosition — anonyme (fallback local)", () => {
  beforeEach(() => {
    useAuthStore.setState({ status: "unauthenticated" });
  });

  it("désactive la query remote et reprend depuis l'entrée AsyncStorage", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([
        makeLocalEntry({ youtubeId: "yt-local", playlistId: 5, progressSeconds: 187 }),
      ]),
    );
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5, "yt-local"), {
      wrapper: Wrapper,
    });

    const callOpts = mockUseWatchSessionsByPlaylist.mock.calls[0]?.[1];
    expect(callOpts?.enabled).toBe(false);

    await waitFor(() => expect(result.current.startSeconds).toBe(187));
  });

  it("une entrée locale complétée reprend à 0 (re-visionnage)", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([
        makeLocalEntry({
          youtubeId: "yt-finie",
          playlistId: 5,
          progressSeconds: 590,
          completed: true,
        }),
      ]),
    );
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5, "yt-finie"), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(useLocalContinueWatchingStore.getState().hydrated).toBe(true));
    expect(result.current.startSeconds).toBe(0);
  });

  it("ignore les entrées d'une autre playlist", async () => {
    await AsyncStorage.setItem(
      CONTINUE_WATCHING_STORAGE_KEY,
      JSON.stringify([
        makeLocalEntry({ youtubeId: "yt-local", playlistId: 9, progressSeconds: 90 }),
      ]),
    );
    const { Wrapper } = wrapWithProviders();
    const { result } = renderHook(() => useResumePosition(5, "yt-local"), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(useLocalContinueWatchingStore.getState().hydrated).toBe(true));
    expect(result.current.startSeconds).toBe(0);
  });
});
