/**
 * Tests du hook useFavorites (apps/mobile/src/favorites/useFavorites.ts).
 *
 * Hook unifié local-first (miroir du web) : visiteur anonyme → favoris
 * AsyncStorage (cap LOCAL_FAVORITES_MAX_ENTRIES, dédup par favoriteKey),
 * user connecté → favoris API (mapping remoteToFavoriteEntry, mutations
 * api-client). Surface identique dans les deux cas (FavoritesApi).
 *
 * Pattern : renderHook + wrapper QueryClient (cf. useBrowseFilters.test.tsx).
 * api.* est stubé via jest.mock('@/api/queries') — pas de MSW en mobile.
 * Le path local utilise le VRAI store (AsyncStorage mock stateful), reset
 * en beforeEach (pattern useRecentlyViewed.test.tsx).
 */

import { type FavoriteEntry, LOCAL_FAVORITES_MAX_ENTRIES } from "@gamestackr/api-client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { FAVORITES_STORAGE_KEY, useLocalFavoritesStore } from "@/favorites/localFavorites";
import { useFavorites } from "@/favorites/useFavorites";
import { wrapWithProviders } from "./test-utils";

// ─── Stubs des hooks api-client ──────────────────────────────────────────────
// On pilote les retours via les variables ci-dessous, réinitialisées en beforeEach.

let mockFavoritesData: { results: unknown[] } | undefined;
let mockIsLoading = false;
const mockUseFavoritesList = jest.fn();
const mockToggleMutate = jest.fn();
const mockDeleteMutate = jest.fn();
const mockClearMutate = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useFavoritesList: (opts: { enabled: boolean }) => {
      mockUseFavoritesList(opts);
      return { data: mockFavoritesData, isLoading: mockIsLoading };
    },
    useToggleFavorite: () => ({ mutate: mockToggleMutate }),
    useDeleteFavorite: () => ({ mutate: mockDeleteMutate }),
    useClearFavorites: () => ({ mutate: mockClearMutate }),
  },
}));

// ─── Mock du store auth ───────────────────────────────────────────────────────
let mockAuthStatus = "unauthenticated";
jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus }),
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

/** Entrée locale valide (shape FavoriteEntry, snapshot minimal). */
function makeGameEntry(id: number, name = `Game ${id}`): FavoriteEntry {
  return {
    type: "game",
    targetId: id,
    addedAt: new Date().toISOString(),
    serverId: null,
    game: { id, name, slug: `game-${id}`, assets: [] } as unknown as FavoriteEntry["game"],
    video: null,
  };
}

function makeVideoEntry(id: number, name = `Épisode ${id}`): FavoriteEntry {
  return {
    type: "video",
    targetId: id,
    addedAt: new Date().toISOString(),
    serverId: null,
    game: null,
    video: {
      id,
      youtube_id: `yt-${id}`,
      name,
      thumbnail_url: "",
      playlist_id: 1,
      game_name: "Zelda",
      game_slug: "zelda",
    },
  };
}

/** Favori distant (shape API `Favorite`). */
const remoteGameFavorite = {
  id: 10,
  type: "game",
  created_at: "2026-01-01T00:00:00Z",
  game: { id: 101, slug: "zelda", name: "Zelda", assets: [] },
  video: null,
};
const remoteVideoFavorite = {
  id: 20,
  type: "video",
  created_at: "2026-01-02T00:00:00Z",
  game: null,
  video: {
    id: 201,
    youtube_id: "yt1",
    name: "Épisode 1",
    thumbnail_url: "",
    playlist_id: 1,
    game_name: "Zelda",
    game_slug: "zelda",
  },
};

// ─── Wrapper ──────────────────────────────────────────────────────────────────
function wrapper({ children }: { children: ReactNode }) {
  const { Wrapper } = wrapWithProviders({ toast: false });
  return <Wrapper>{children}</Wrapper>;
}

/** Monte le hook et attend la fin de l'hydratation locale (mode anonyme). */
async function renderHydrated() {
  const utils = renderHook(() => useFavorites(), { wrapper });
  await waitFor(() => expect(utils.result.current.isLoading).toBe(false));
  return utils;
}

/** Marque le store local comme déjà hydraté — pour les tests du path remote
 *  (évite qu'une hydratation AsyncStorage se résolve hors act() après les
 *  assertions synchrones). */
function markLocalHydrated() {
  useLocalFavoritesStore.setState({ items: [], hydrated: true });
}

describe("useFavorites", () => {
  beforeEach(async () => {
    mockAuthStatus = "unauthenticated";
    mockFavoritesData = undefined;
    mockIsLoading = false;
    mockUseFavoritesList.mockReset();
    mockToggleMutate.mockReset();
    mockDeleteMutate.mockReset();
    mockClearMutate.mockReset();
    await AsyncStorage.clear();
    useLocalFavoritesStore.setState({ items: [], hydrated: false });
  });

  // ─── Mode anonyme (path local AsyncStorage) ────────────────────────────────

  it("anonyme : la query remote reste désactivée (enabled=false)", async () => {
    await renderHydrated();
    expect(mockUseFavoritesList).toHaveBeenCalledWith({ enabled: false });
  });

  it("anonyme : isLoading=true tant que l'hydratation AsyncStorage n'est pas finie", async () => {
    const { result } = renderHook(() => useFavorites(), { wrapper });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
  });

  it("anonyme : expose les entrées persistées valides, écarte les invalides", async () => {
    await AsyncStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify([makeGameEntry(1), { type: "game", targetId: 2 }, "junk", null]),
    );

    const { result } = await renderHydrated();

    // Seule l'entrée valide survit (l'entrée sans snapshot `game` est écartée).
    expect(result.current.items.map((it) => it.targetId)).toEqual([1]);
    expect(result.current.isFavorite("game", 1)).toBe(true);
    expect(result.current.isFavorite("game", 2)).toBe(false);
  });

  it("anonyme : toggle ajoute en tête (serverId null, addedAt réécrit) et persiste", async () => {
    const { result } = await renderHydrated();

    act(() => result.current.toggle(makeGameEntry(7)));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]).toMatchObject({ type: "game", targetId: 7, serverId: null });
    expect(typeof result.current.items[0]?.addedAt).toBe("string");

    const raw = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
    expect(JSON.parse(raw ?? "[]")).toHaveLength(1);
    // Aucune mutation remote sur le path local.
    expect(mockToggleMutate).not.toHaveBeenCalled();
  });

  it("anonyme : toggle sur une cible déjà présente la retire (dédup favoriteKey)", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.toggle(makeGameEntry(7));
      result.current.toggle(makeGameEntry(7));
    });

    expect(result.current.items).toEqual([]);
  });

  it("anonyme : un jeu et une vidéo de même id ne collisionnent pas", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.toggle(makeGameEntry(5));
      result.current.toggle(makeVideoEntry(5));
    });

    expect(result.current.items).toHaveLength(2);
    expect(result.current.isFavorite("game", 5)).toBe(true);
    expect(result.current.isFavorite("video", 5)).toBe(true);
  });

  it(`anonyme : cap à LOCAL_FAVORITES_MAX_ENTRIES (${LOCAL_FAVORITES_MAX_ENTRIES})`, async () => {
    // Seed direct du store (toggler 500 fois serait inutilement lent).
    const seed = Array.from({ length: LOCAL_FAVORITES_MAX_ENTRIES }, (_, i) =>
      makeGameEntry(i + 1),
    );
    useLocalFavoritesStore.setState({ items: seed, hydrated: true });

    const { result } = await renderHydrated();

    act(() => result.current.toggle(makeVideoEntry(9999)));

    expect(result.current.items).toHaveLength(LOCAL_FAVORITES_MAX_ENTRIES);
    // Le nouveau est en tête, le plus ancien (queue) est éjecté.
    expect(result.current.items[0]?.targetId).toBe(9999);
    expect(result.current.isFavorite("game", LOCAL_FAVORITES_MAX_ENTRIES)).toBe(false);
  });

  it("anonyme : remove(type, targetId) retire la cible", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.toggle(makeGameEntry(1));
      result.current.toggle(makeGameEntry(2));
      result.current.remove("game", 1);
    });

    expect(result.current.items.map((it) => it.targetId)).toEqual([2]);
  });

  it("anonyme : clear() vide tout, clear('game') ne retire que les jeux", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.toggle(makeGameEntry(1));
      result.current.toggle(makeVideoEntry(2));
      result.current.clear("game");
    });
    expect(result.current.items.map((it) => it.type)).toEqual(["video"]);

    act(() => result.current.clear());
    expect(result.current.items).toEqual([]);
  });

  // ─── Mode connecté (path remote API) ───────────────────────────────────────

  it("connecté : items = favoris API mappés en FavoriteEntry (serverId = pk)", async () => {
    mockAuthStatus = "authenticated";
    markLocalHydrated();
    mockFavoritesData = { results: [remoteGameFavorite, remoteVideoFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(mockUseFavoritesList).toHaveBeenCalledWith({ enabled: true });
    expect(result.current.items).toHaveLength(2);
    expect(result.current.items[0]).toMatchObject({ type: "game", targetId: 101, serverId: 10 });
    expect(result.current.items[1]).toMatchObject({ type: "video", targetId: 201, serverId: 20 });
  });

  it("connecté : isFavorite isole les types (game vs video)", () => {
    mockAuthStatus = "authenticated";
    markLocalHydrated();
    mockFavoritesData = { results: [remoteGameFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.isFavorite("game", 101)).toBe(true);
    expect(result.current.isFavorite("video", 101)).toBe(false);
  });

  it("connecté : isLoading reflète la query", () => {
    mockAuthStatus = "authenticated";
    markLocalHydrated();
    mockIsLoading = true;

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.isLoading).toBe(true);
  });

  it("connecté : toggle(entry) délègue à useToggleFavorite avec {type, id}", () => {
    mockAuthStatus = "authenticated";
    markLocalHydrated();
    mockFavoritesData = { results: [] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    act(() => result.current.toggle(makeGameEntry(42)));

    expect(mockToggleMutate).toHaveBeenCalledTimes(1);
    expect(mockToggleMutate).toHaveBeenCalledWith({ type: "game", id: 42 });
  });

  it("connecté : remove avec serverId connu → DELETE par pk du favori", () => {
    mockAuthStatus = "authenticated";
    markLocalHydrated();
    mockFavoritesData = { results: [remoteGameFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    act(() => result.current.remove("game", 101));

    expect(mockDeleteMutate).toHaveBeenCalledTimes(1);
    expect(mockDeleteMutate).toHaveBeenCalledWith(10);
    expect(mockToggleMutate).not.toHaveBeenCalled();
  });

  it("connecté : remove sans serverId résolu → fallback toggle (idempotent serveur)", () => {
    mockAuthStatus = "authenticated";
    markLocalHydrated();
    mockFavoritesData = { results: [] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    act(() => result.current.remove("game", 999));

    expect(mockDeleteMutate).not.toHaveBeenCalled();
    expect(mockToggleMutate).toHaveBeenCalledWith({ type: "game", id: 999 });
  });

  it("connecté : clear délègue à useClearFavorites (filtre par type propagé)", () => {
    mockAuthStatus = "authenticated";
    markLocalHydrated();
    mockFavoritesData = { results: [] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    act(() => result.current.clear("video"));

    expect(mockClearMutate).toHaveBeenCalledWith("video");
  });

  // ─── Bascule local ↔ remote ────────────────────────────────────────────────

  it("bascule anonyme → connecté : les items passent du local au remote", async () => {
    await AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([makeGameEntry(1)]));

    const { result, rerender } = await renderHydrated();
    expect(result.current.items.map((it) => it.targetId)).toEqual([1]);

    // Login : le hook bascule sur la liste API (le local reste intact —
    // c'est la migration au login qui le purgera, pas la bascule).
    mockAuthStatus = "authenticated";
    mockFavoritesData = { results: [remoteGameFavorite] };
    rerender({});

    expect(result.current.items.map((it) => it.targetId)).toEqual([101]);
    expect(result.current.items[0]?.serverId).toBe(10);
  });
});
