/**
 * Tests du hook useFavorites (apps/mobile/src/favorites/useFavorites.ts).
 *
 * Ce hook dérive la liste des favoris distants (jeux + vidéos), expose
 * isFavorite(target) via deux Sets séparés, et délègue toggle/remove aux
 * mutations api-client. En mode anonyme la query est désactivée et tout
 * retourne vide sans appel réseau.
 *
 * Pattern : renderHook + wrapper QueryClient (cf. useBrowseFilters.test.tsx).
 * api.* est stubé via jest.mock('@/api/queries') — pas de MSW en mobile.
 */

import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { useFavorites } from "@/favorites/useFavorites";
import { wrapWithProviders } from "./test-utils";

// ─── Stubs des hooks api-client ──────────────────────────────────────────────
// On pilote les retours via les variables ci-dessous, réinitialisées en beforeEach.

let mockFavoritesData: { results: unknown[] } | undefined;
let mockIsLoading = false;
const mockToggleMutate = jest.fn();
const mockDeleteMutate = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useFavoritesList: (_opts?: unknown) => ({
      data: mockFavoritesData,
      isLoading: mockIsLoading,
    }),
    useToggleFavorite: () => ({ mutate: mockToggleMutate }),
    useDeleteFavorite: () => ({ mutate: mockDeleteMutate }),
  },
}));

// ─── Mock du store auth ───────────────────────────────────────────────────────
let mockAuthStatus = "unauthenticated";
jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus }),
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────
const gameFavorite = {
  id: 10,
  game: { id: 101, slug: "zelda", name: "Zelda" },
  video: null,
};
const videoFavorite = {
  id: 20,
  video: { id: 201, youtube_id: "yt1", name: "Épisode 1" },
  game: null,
};
// Favori dont l'id de video est identique à l'id du jeu ci-dessus (test isolation Sets)
const videoFavoriteWithSameIdAsGame = {
  id: 30,
  video: { id: 101, youtube_id: "yt2", name: "Épisode conflit" },
  game: null,
};

// ─── Wrapper ──────────────────────────────────────────────────────────────────
function wrapper({ children }: { children: ReactNode }) {
  const { Wrapper } = wrapWithProviders({ toast: false });
  return <Wrapper>{children}</Wrapper>;
}

describe("useFavorites", () => {
  beforeEach(() => {
    mockAuthStatus = "unauthenticated";
    mockFavoritesData = undefined;
    mockIsLoading = false;
    mockToggleMutate.mockReset();
    mockDeleteMutate.mockReset();
  });

  // ─── Mode anonyme ─────────────────────────────────────────────────────────

  it("anonyme : retourne items=[] et isLoading=false même si la query charge", () => {
    // La query est gated sur isAuthenticated — même si isLoading serait true,
    // le hook doit renvoyer false (isLoading = isAuthenticated && isLoading).
    mockAuthStatus = "unauthenticated";
    mockIsLoading = true;

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.items).toEqual([]);
    expect(result.current.games).toEqual([]);
    expect(result.current.videos).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("anonyme : isFavorite retourne false pour tout target", () => {
    mockAuthStatus = "unauthenticated";
    mockFavoritesData = undefined;

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.isFavorite({ type: "game", id: 101 })).toBe(false);
    expect(result.current.isFavorite({ type: "video", id: 201 })).toBe(false);
  });

  // ─── Mode authentifié ─────────────────────────────────────────────────────

  it("authentifié : items contient tous les favoris (game + video)", () => {
    mockAuthStatus = "authenticated";
    mockFavoritesData = { results: [gameFavorite, videoFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.items).toHaveLength(2);
  });

  it("games ne contient que les favoris avec f.game != null", () => {
    mockAuthStatus = "authenticated";
    mockFavoritesData = { results: [gameFavorite, videoFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.games).toHaveLength(1);
    // biome-ignore lint/suspicious/noExplicitAny: shape dynamique pour le test
    expect((result.current.games[0] as any).game.id).toBe(101);
  });

  it("videos ne contient que les favoris avec f.video != null", () => {
    mockAuthStatus = "authenticated";
    mockFavoritesData = { results: [gameFavorite, videoFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.videos).toHaveLength(1);
    // biome-ignore lint/suspicious/noExplicitAny: shape dynamique pour le test
    expect((result.current.videos[0] as any).video.id).toBe(201);
  });

  it("data undefined → items=[], games=[], videos=[]", () => {
    mockAuthStatus = "authenticated";
    mockFavoritesData = undefined;

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.items).toEqual([]);
    expect(result.current.games).toEqual([]);
    expect(result.current.videos).toEqual([]);
  });

  it("isLoading=true quand authentifié ET query en chargement", () => {
    mockAuthStatus = "authenticated";
    mockFavoritesData = undefined;
    mockIsLoading = true;

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.isLoading).toBe(true);
  });

  // ─── isFavorite : isolation des Sets par type ─────────────────────────────

  it("isFavorite({type:'game', id}) ne reconnaît pas un id de vidéo homonyme", () => {
    // videoFavoriteWithSameIdAsGame a video.id === 101, même que game.id de gameFavorite.
    // isFavorite({type:'game', id:101}) doit retourner true (jeu en favori).
    // isFavorite({type:'video', id:101}) doit retourner true (vidéo en favori).
    // Mais ces deux ensembles sont indépendants : un id qui n'est dans que l'un
    // des deux sets ne doit pas « fuiter » dans l'autre.
    mockAuthStatus = "authenticated";
    mockFavoritesData = { results: [gameFavorite, videoFavoriteWithSameIdAsGame] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    // L'id 101 est dans le set jeux (gameFavorite.game.id = 101)
    expect(result.current.isFavorite({ type: "game", id: 101 })).toBe(true);
    // L'id 101 est aussi dans le set vidéos (videoFavoriteWithSameIdAsGame.video.id = 101)
    expect(result.current.isFavorite({ type: "video", id: 101 })).toBe(true);

    // Un id absent de chaque set → false
    expect(result.current.isFavorite({ type: "game", id: 999 })).toBe(false);
    expect(result.current.isFavorite({ type: "video", id: 999 })).toBe(false);
  });

  it("isFavorite({type:'game'}) ne retourne pas true pour un id uniquement en vidéo", () => {
    mockAuthStatus = "authenticated";
    // Seul videoFavorite : video.id = 201, pas de jeu avec id=201
    mockFavoritesData = { results: [videoFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    expect(result.current.isFavorite({ type: "game", id: 201 })).toBe(false);
    expect(result.current.isFavorite({ type: "video", id: 201 })).toBe(true);
  });

  // ─── toggle / remove ──────────────────────────────────────────────────────

  it("toggle délègue à useToggleFavorite.mutate avec la target", () => {
    mockAuthStatus = "authenticated";
    mockFavoritesData = { results: [] };
    const target = { type: "game" as const, id: 42 };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    act(() => result.current.toggle(target));

    expect(mockToggleMutate).toHaveBeenCalledTimes(1);
    expect(mockToggleMutate).toHaveBeenCalledWith(target);
  });

  it("remove délègue à useDeleteFavorite.mutate avec le pk du FAVORI (pas la cible)", () => {
    mockAuthStatus = "authenticated";
    mockFavoritesData = { results: [gameFavorite] };

    const { result } = renderHook(() => useFavorites(), { wrapper });

    // On passe l'id du favori (10), pas l'id du jeu (101)
    act(() => result.current.remove(10));

    expect(mockDeleteMutate).toHaveBeenCalledTimes(1);
    expect(mockDeleteMutate).toHaveBeenCalledWith(10);
  });
});
