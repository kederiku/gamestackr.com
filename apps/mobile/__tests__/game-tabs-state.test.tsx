/**
 * Tests useGameTabsState — composition dynamique des onglets selon la
 * catégorie du jeu + navigation (select / isActive / activeIndex).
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
    ...overrides,
  } as GameDetail;
}

describe("useGameTabsState", () => {
  it("COLLECTION avec jeux inclus + playlists → games, playlists, about, versions", () => {
    const { result } = renderHook(() =>
      useGameTabsState(
        game({ category: "COLLECTION", included_games: [{ id: 1 }] as never, playlists_count: 3 }),
      ),
    );
    expect(result.current.tabs).toEqual(["games", "playlists", "about", "versions"]);
    expect(result.current.active).toBe("games");
    expect(result.current.activeIndex).toBe(0);
  });

  it("COLLECTION avec jeux inclus sans playlist → games, about, versions", () => {
    const { result } = renderHook(() =>
      useGameTabsState(
        game({ category: "COLLECTION", included_games: [{ id: 1 }] as never, playlists_count: 0 }),
      ),
    );
    expect(result.current.tabs).toEqual(["games", "about", "versions"]);
  });

  it("catégorie standard → playlists, about, versions", () => {
    const { result } = renderHook(() => useGameTabsState(game({ category: "MAIN_GAME" })));
    expect(result.current.tabs).toEqual(["playlists", "about", "versions"]);
    expect(result.current.active).toBe("playlists");
  });

  it("COLLECTION sans jeu inclus → tabs standard (pas d'onglet vide 'Jeux inclus')", () => {
    const { result } = renderHook(() =>
      useGameTabsState(game({ category: "COLLECTION", included_games: [] })),
    );
    expect(result.current.tabs).toEqual(["playlists", "about", "versions"]);
  });

  it("select change l'onglet actif, isActive et activeIndex", () => {
    const { result } = renderHook(() => useGameTabsState(game({ category: "MAIN_GAME" })));
    expect(result.current.isActive("playlists")).toBe(true);
    act(() => result.current.select("about"));
    expect(result.current.active).toBe("about");
    expect(result.current.isActive("about")).toBe(true);
    expect(result.current.isActive("playlists")).toBe(false);
    expect(result.current.activeIndex).toBe(1);
  });
});
