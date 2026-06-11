/**
 * Tests du hook useRecentlyViewed (apps/mobile/src/lib/useRecentlyViewed.ts) —
 * équivalent AsyncStorage du hook web (max 10, TTL 7 jours, dédup slug).
 *
 * Couvre :
 *   (1) hydratation au mount : les entrées valides persistées sont exposées.
 *   (2) TTL : les entrées vues il y a plus de 7 jours sont purgées à l'hydratation.
 *   (3) add : snapshot léger inséré en tête + persisté sous la bonne clé.
 *   (4) dédup slug : re-voir un jeu le remonte en tête sans doublon.
 *   (5) cap : jamais plus de 10 entrées, la plus ancienne éjectée.
 *   (6) add sans slug → no-op.
 *   (7) remove / clear.
 *
 * Le store étant module-level, son état est reset en beforeEach (pattern
 * home-store.test.ts) ; AsyncStorage (mock stateful) est clear() aussi.
 */

import type { components } from "@gamestackr/api-types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import {
  type RecentlyViewedGame,
  useRecentlyViewed,
  useRecentlyViewedStore,
} from "@/lib/useRecentlyViewed";

type Game = components["schemas"]["Game"];

const STORAGE_KEY = "gamestackr.recently-viewed";
const DAY_MS = 24 * 60 * 60 * 1000;

/** Fixture minimale : seuls les champs consommés par le hook sont posés. */
const makeGame = (id: number, slug: string | null = `game-${id}`): Game =>
  ({
    id,
    name: `Game ${id}`,
    slug,
    assets: [],
  }) as unknown as Game;

const makeEntry = (slug: string, ageMs: number): RecentlyViewedGame => ({
  id: 1,
  name: slug,
  slug,
  assets: [],
  viewedAt: new Date(Date.now() - ageMs).toISOString(),
});

/** Monte le hook et attend la fin de l'hydratation AsyncStorage. */
async function renderHydrated() {
  const utils = renderHook(() => useRecentlyViewed());
  await waitFor(() => expect(utils.result.current.hydrated).toBe(true));
  return utils;
}

describe("useRecentlyViewed", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useRecentlyViewedStore.setState({ items: [], hydrated: false });
  });

  // ─── (1) hydratation ────────────────────────────────────────────────────────

  it("expose les entrées persistées après hydratation au mount", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([makeEntry("zelda", DAY_MS), makeEntry("mario", 2 * DAY_MS)]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.slug)).toEqual(["zelda", "mario"]);
  });

  // ─── (2) TTL 7 jours ────────────────────────────────────────────────────────

  it("purge les entrées vues il y a plus de 7 jours, garde les fraîches", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        makeEntry("frais", 6 * DAY_MS),
        makeEntry("périmé", 8 * DAY_MS),
        makeEntry("très-périmé", 30 * DAY_MS),
      ]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.slug)).toEqual(["frais"]);
  });

  it("écarte les entrées au shape invalide à l'hydratation", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([makeEntry("valide", DAY_MS), { slug: 42 }, "junk", null]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.slug)).toEqual(["valide"]);
  });

  // ─── (3) add : snapshot léger + persistance ─────────────────────────────────

  it("add insère un snapshot léger en tête et persiste sous la bonne clé", async () => {
    const { result } = await renderHydrated();
    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    act(() => {
      result.current.add(makeGame(7, "hollow-knight"));
    });

    const [entry] = result.current.items;
    expect(entry).toMatchObject({ id: 7, name: "Game 7", slug: "hollow-knight", assets: [] });
    expect(typeof entry?.viewedAt).toBe("string");
    expect(setItemSpy).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(result.current.items));
  });

  // ─── (4) dédup slug + remontée en tête ──────────────────────────────────────

  it("re-voir un jeu déjà présent le remonte en tête sans doublon", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.add(makeGame(1, "zelda"));
      result.current.add(makeGame(2, "mario"));
      result.current.add(makeGame(1, "zelda"));
    });

    expect(result.current.items.map((it) => it.slug)).toEqual(["zelda", "mario"]);
    expect(result.current.items).toHaveLength(2);
  });

  // ─── (5) cap à 10 ───────────────────────────────────────────────────────────

  it("cap à 10 entrées : la plus ancienne est éjectée", async () => {
    const { result } = await renderHydrated();

    act(() => {
      for (let i = 1; i <= 11; i++) result.current.add(makeGame(i));
    });

    expect(result.current.items).toHaveLength(10);
    // Ordre : le plus récent en tête, le tout premier add (game-1) éjecté.
    expect(result.current.items[0]?.slug).toBe("game-11");
    expect(result.current.items.map((it) => it.slug)).not.toContain("game-1");
  });

  // ─── (6) add sans slug ──────────────────────────────────────────────────────

  it("add d'un jeu sans slug → no-op", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.add(makeGame(1, null));
    });

    expect(result.current.items).toEqual([]);
  });

  // ─── (7) remove / clear ─────────────────────────────────────────────────────

  it("remove retire l'entrée ciblée par slug", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.add(makeGame(1, "zelda"));
      result.current.add(makeGame(2, "mario"));
      result.current.remove("zelda");
    });

    expect(result.current.items.map((it) => it.slug)).toEqual(["mario"]);
  });

  it("clear vide la liste et persiste un tableau vide", async () => {
    const { result } = await renderHydrated();
    act(() => {
      result.current.add(makeGame(1));
    });

    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    act(() => {
      result.current.clear();
    });

    expect(result.current.items).toEqual([]);
    expect(setItemSpy).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify([]));
  });
});
