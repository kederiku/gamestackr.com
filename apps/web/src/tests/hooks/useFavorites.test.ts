/** Tests de `useLocalFavorites` — persistance localStorage du visiteur anonyme. */

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { type FavoriteEntry, useLocalFavorites } from "@/favorites/useFavorites";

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
  video: null,
};

const videoEntry: FavoriteEntry = {
  type: "video",
  targetId: 12,
  addedAt: "",
  serverId: null,
  game: null,
  video: {
    id: 12,
    youtube_id: "vid123",
    name: "Celeste — Chapitre 1",
    thumbnail_url: "",
    playlist_id: 7,
    game_name: "Celeste",
    game_slug: "celeste",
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

  it("conserve les ajouts faits depuis deux boutons montés dans le même onglet", () => {
    const first = renderHook(() => useLocalFavorites());
    const second = renderHook(() => useLocalFavorites());
    act(() => first.result.current.toggle(gameEntry));
    act(() => second.result.current.toggle(videoEntry));
    expect(first.result.current.isFavorite("video", 12)).toBe(true);
    expect(second.result.current.isFavorite("game", 5)).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")).toHaveLength(2);
  });

  it("distingue jeu et vidéo de même id", () => {
    const { result } = renderHook(() => useLocalFavorites());
    const gameSameId: FavoriteEntry = { ...gameEntry, targetId: 12 };

    act(() => result.current.toggle(gameSameId));
    act(() => result.current.toggle(videoEntry));

    expect(result.current.isFavorite("game", 12)).toBe(true);
    expect(result.current.isFavorite("video", 12)).toBe(true);
    expect(result.current.items).toHaveLength(2);
  });

  it("remove retire une cible précise", () => {
    const { result } = renderHook(() => useLocalFavorites());
    act(() => result.current.toggle(gameEntry));
    act(() => result.current.toggle(videoEntry));

    act(() => result.current.remove("game", 5));
    expect(result.current.isFavorite("game", 5)).toBe(false);
    expect(result.current.isFavorite("video", 12)).toBe(true);
  });

  it("clear(type) ne purge que le type ciblé", () => {
    const { result } = renderHook(() => useLocalFavorites());
    act(() => result.current.toggle(gameEntry));
    act(() => result.current.toggle(videoEntry));

    act(() => result.current.clear("game"));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.isFavorite("video", 12)).toBe(true);

    act(() => result.current.clear());
    expect(result.current.items).toHaveLength(0);
  });

  it("ignore les entrées corrompues et détache les identifiants serveur du stockage local", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([null, { ...gameEntry, serverId: 42 }, { type: "video" }]),
    );
    const { result } = renderHook(() => useLocalFavorites());
    expect(result.current.items).toEqual([gameEntry]);
    const { toggle, remove, clear } = result.current;
    act(() => toggle(videoEntry));
    expect(result.current.toggle).toBe(toggle);
    expect(result.current.remove).toBe(remove);
    expect(result.current.clear).toBe(clear);
  });

  it("hydrate depuis un localStorage existant", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([gameEntry]));
    const { result } = renderHook(() => useLocalFavorites());
    expect(result.current.isFavorite("game", 5)).toBe(true);
  });
});
