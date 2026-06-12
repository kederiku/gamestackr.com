/**
 * Tests useGameTabsState — composition dynamique des onglets selon le CONTENU
 * du jeu (parité web : pas d'onglet vide) + navigation (select / isActive /
 * activeIndex). L'id "details" est aligné sur la section web (`?tab=details`).
 */

import type { components } from "@gamestackr/api-types";
import { act, renderHook } from "@testing-library/react-native";
import { useGameTabsState } from "@/components/game-detail/game-tabs/useGameTabsState";

type GameDetail = components["schemas"]["GameDetail"];

function game(overrides: Partial<GameDetail>): GameDetail {
  return {
    category: "MAIN_GAME",
    included_games: [],
    playlists_count: 0,
    releases: [],
    age_ratings: [],
    ...overrides,
  } as GameDetail;
}

const oneRelease = [{ id: 1, platform: { id: 1, name: "PS5" } }] as never;
const oneRating = [{ age_rating: { id: 1, code: "18" }, descriptors: [] }] as never;

describe("useGameTabsState", () => {
  it("COLLECTION avec jeux inclus + playlists + releases → games, playlists, details, versions", () => {
    const { result } = renderHook(() =>
      useGameTabsState(
        game({
          category: "COLLECTION",
          included_games: [{ id: 1 }] as never,
          playlists_count: 3,
          releases: oneRelease,
        }),
      ),
    );
    expect(result.current.tabs).toEqual(["games", "playlists", "details", "versions"]);
    expect(result.current.active).toBe("games");
    expect(result.current.activeIndex).toBe(0);
  });

  it("COLLECTION avec jeux inclus sans playlist ni release → games, details", () => {
    const { result } = renderHook(() =>
      useGameTabsState(
        game({ category: "COLLECTION", included_games: [{ id: 1 }] as never, playlists_count: 0 }),
      ),
    );
    expect(result.current.tabs).toEqual(["games", "details"]);
  });

  it("catégorie standard avec playlists + releases → playlists, details, versions", () => {
    const { result } = renderHook(() =>
      useGameTabsState(game({ category: "MAIN_GAME", playlists_count: 2, releases: oneRelease })),
    );
    expect(result.current.tabs).toEqual(["playlists", "details", "versions"]);
    expect(result.current.active).toBe("playlists");
  });

  it("jeu sans playlist ni release ni classification → details seul (jamais d'onglet vide)", () => {
    const { result } = renderHook(() => useGameTabsState(game({ category: "MAIN_GAME" })));
    expect(result.current.tabs).toEqual(["details"]);
    expect(result.current.active).toBe("details");
  });

  it("age_ratings sans release → versions présent (classification détaillée non perdue)", () => {
    const { result } = renderHook(() =>
      useGameTabsState(game({ category: "MAIN_GAME", age_ratings: oneRating })),
    );
    expect(result.current.tabs).toEqual(["details", "versions"]);
  });

  it("COLLECTION sans jeu inclus → pas d'onglet vide 'Jeux inclus'", () => {
    const { result } = renderHook(() =>
      useGameTabsState(
        game({
          category: "COLLECTION",
          included_games: [],
          playlists_count: 1,
          releases: oneRelease,
        }),
      ),
    );
    expect(result.current.tabs).toEqual(["playlists", "details", "versions"]);
  });

  it("select change l'onglet actif, isActive et activeIndex", () => {
    const { result } = renderHook(() =>
      useGameTabsState(game({ category: "MAIN_GAME", playlists_count: 1, releases: oneRelease })),
    );
    expect(result.current.isActive("playlists")).toBe(true);
    act(() => result.current.select("details"));
    expect(result.current.active).toBe("details");
    expect(result.current.isActive("details")).toBe(true);
    expect(result.current.isActive("playlists")).toBe(false);
    expect(result.current.activeIndex).toBe(1);
  });
});
