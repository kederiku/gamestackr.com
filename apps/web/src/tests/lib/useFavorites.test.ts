/** Tests de `useLocalFavorites` — persistance localStorage du visiteur anonyme. */

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { type FavoriteEntry, useLocalFavorites } from "@/lib/useFavorites";

const STORAGE_KEY = "gamestackr.favorites";

const gameEntry: FavoriteEntry = {
  type: "game",
  targetId: 5,
  addedAt: "",
  serverId: null,
  game: {
    id: 5,
    slug: "hollow-knight",
    name: "Hollow Knight",
    assets: [],
    first_release_year: 2017,
    category: "MAIN_GAME",
  } as never,
  playlist: null,
};

const playlistEntry: FavoriteEntry = {
  type: "playlist",
  targetId: 12,
  addedAt: "",
  serverId: null,
  game: null,
  playlist: {
    id: 12,
    name: "Run",
    game: { id: 5, slug: "hollow-knight", name: "Hollow Knight", assets: [] } as never,
    first_video_youtube_id: "vid123",
  } as never,
};

afterEach(() => {
  localStorage.clear();
});

describe("useLocalFavorites", () => {
  it("toggle ajoute puis retire, et persiste en localStorage", () => {
    const { result } = renderHook(() => useLocalFavorites());

    expect(result.current.isFavorite("game", 5)).toBe(false);

    act(() => result.current.toggle(gameEntry));
    expect(result.current.isFavorite("game", 5)).toBe(true);
    expect(result.current.items).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(1);

    act(() => result.current.toggle(gameEntry));
    expect(result.current.isFavorite("game", 5)).toBe(false);
    expect(result.current.items).toHaveLength(0);
  });

  it("distingue jeu et playlist de même id", () => {
    const { result } = renderHook(() => useLocalFavorites());
    const gameSameId: FavoriteEntry = { ...gameEntry, targetId: 12 };

    act(() => result.current.toggle(gameSameId));
    act(() => result.current.toggle(playlistEntry));

    expect(result.current.isFavorite("game", 12)).toBe(true);
    expect(result.current.isFavorite("playlist", 12)).toBe(true);
    expect(result.current.items).toHaveLength(2);
  });

  it("remove retire une cible précise", () => {
    const { result } = renderHook(() => useLocalFavorites());
    act(() => result.current.toggle(gameEntry));
    act(() => result.current.toggle(playlistEntry));

    act(() => result.current.remove("game", 5));
    expect(result.current.isFavorite("game", 5)).toBe(false);
    expect(result.current.isFavorite("playlist", 12)).toBe(true);
  });

  it("clear(type) ne purge que le type ciblé", () => {
    const { result } = renderHook(() => useLocalFavorites());
    act(() => result.current.toggle(gameEntry));
    act(() => result.current.toggle(playlistEntry));

    act(() => result.current.clear("game"));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.isFavorite("playlist", 12)).toBe(true);

    act(() => result.current.clear());
    expect(result.current.items).toHaveLength(0);
  });

  it("hydrate depuis un localStorage existant", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([gameEntry]));
    const { result } = renderHook(() => useLocalFavorites());
    expect(result.current.isFavorite("game", 5)).toBe(true);
  });
});
