/**
 * Tests du hook useRecentSearches (apps/mobile/src/lib/useRecentSearches.ts) —
 * équivalent AsyncStorage du hook web (max 5, TTL 14 jours, dédup
 * case-insensitive avec remontée en tête).
 *
 * Couvre :
 *   (1) hydratation au mount : les entrées valides persistées sont exposées.
 *   (2) TTL : les recherches de plus de 14 jours sont purgées à l'hydratation.
 *   (3) add : trim + ignore les saisies vides, persiste sous la bonne clé.
 *   (4) dédup case-insensitive : re-chercher le même terme le remonte en tête.
 *   (5) cap : jamais plus de 5 entrées, la plus ancienne éjectée.
 *   (6) remove (match exact) / clear.
 *
 * Le store étant module-level, son état est reset en beforeEach (pattern
 * home-store.test.ts) ; AsyncStorage (mock stateful) est clear() aussi.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import {
  type RecentSearch,
  useRecentSearches,
  useRecentSearchesStore,
} from "@/lib/useRecentSearches";

const STORAGE_KEY = "gamestackr.recent-searches";
const DAY_MS = 24 * 60 * 60 * 1000;

const makeEntry = (query: string, ageMs: number): RecentSearch => ({
  query,
  searchedAt: new Date(Date.now() - ageMs).toISOString(),
});

/** Monte le hook et attend la fin de l'hydratation AsyncStorage. */
async function renderHydrated() {
  const utils = renderHook(() => useRecentSearches());
  await waitFor(() => expect(utils.result.current.hydrated).toBe(true));
  return utils;
}

describe("useRecentSearches", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useRecentSearchesStore.setState({ items: [], hydrated: false });
  });

  // ─── (1) hydratation ────────────────────────────────────────────────────────

  it("expose les recherches persistées après hydratation au mount", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([makeEntry("zelda", DAY_MS), makeEntry("hades", 2 * DAY_MS)]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.query)).toEqual(["zelda", "hades"]);
  });

  // ─── (2) TTL 14 jours ───────────────────────────────────────────────────────

  it("purge les recherches de plus de 14 jours, garde les fraîches", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        makeEntry("fraîche", 13 * DAY_MS),
        makeEntry("périmée", 15 * DAY_MS),
        makeEntry("très-périmée", 60 * DAY_MS),
      ]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.query)).toEqual(["fraîche"]);
  });

  it("écarte les entrées au shape invalide à l'hydratation", async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([makeEntry("valide", DAY_MS), { query: 42 }, "junk", null]),
    );

    const { result } = await renderHydrated();

    expect(result.current.items.map((it) => it.query)).toEqual(["valide"]);
  });

  // ─── (3) add : trim + persistance ───────────────────────────────────────────

  it("add trim la saisie et persiste sous la bonne clé", async () => {
    const { result } = await renderHydrated();
    const setItemSpy = jest.spyOn(AsyncStorage, "setItem");
    setItemSpy.mockClear();

    act(() => {
      result.current.add("  silksong  ");
    });

    expect(result.current.items[0]?.query).toBe("silksong");
    expect(typeof result.current.items[0]?.searchedAt).toBe("string");
    expect(setItemSpy).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(result.current.items));
  });

  it("add d'une saisie vide ou whitespace → no-op", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.add("");
      result.current.add("   ");
    });

    expect(result.current.items).toEqual([]);
  });

  // ─── (4) dédup case-insensitive + remontée en tête ──────────────────────────

  it("re-chercher le même terme (casse différente) le remonte en tête sans doublon", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.add("zelda");
      result.current.add("hades");
      result.current.add("ZELDA");
    });

    // La nouvelle casse remplace l'ancienne, en tête, sans doublon.
    expect(result.current.items.map((it) => it.query)).toEqual(["ZELDA", "hades"]);
  });

  // ─── (5) cap à 5 ────────────────────────────────────────────────────────────

  it("cap à 5 entrées : la plus ancienne est éjectée", async () => {
    const { result } = await renderHydrated();

    act(() => {
      for (const q of ["a", "b", "c", "d", "e", "f"]) result.current.add(q);
    });

    expect(result.current.items.map((it) => it.query)).toEqual(["f", "e", "d", "c", "b"]);
  });

  // ─── (6) remove / clear ─────────────────────────────────────────────────────

  it("remove retire l'entrée par match exact", async () => {
    const { result } = await renderHydrated();

    act(() => {
      result.current.add("zelda");
      result.current.add("hades");
      result.current.remove("zelda");
    });

    expect(result.current.items.map((it) => it.query)).toEqual(["hades"]);
  });

  it("clear vide la liste et persiste un tableau vide", async () => {
    const { result } = await renderHydrated();
    act(() => {
      result.current.add("zelda");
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
