/**
 * Tests useStudiosFilter — filtrage / tri / topStudios / groupes / matchesSearch.
 */

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useStudiosFilter } from "@/lib/useStudiosFilter";

describe("useStudiosFilter", () => {
  const studios = [
    { id: 1, name: "Bethesda", slug: "bethesda", games_count: 50, country: { name: "USA" } },
    { id: 2, name: "Atlus", slug: "atlus", games_count: 30, country: { name: "Japon" } },
    { id: 3, name: "0verflow", slug: "overflow", games_count: 5, country: null },
    { id: 4, name: "Capcom", slug: "capcom", games_count: 80, country: { name: "Japon" } },
    { id: 5, name: "DontStarve", slug: "", games_count: 10, country: null }, // skipped (no slug)
  ] as never;

  it("items undefined → sorted vide", () => {
    const { result } = renderHook(() => useStudiosFilter(undefined, 12));
    expect(result.current.sorted).toEqual([]);
    expect(result.current.matchCount).toBe(0);
  });

  it("items filtré sur slug + tri alpha FR", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    expect(result.current.sorted.length).toBe(4); // skipped slug:""
    expect(result.current.sorted[0]?.name).toBe("0verflow");
    expect(result.current.sorted[1]?.name).toBe("Atlus");
  });

  it("topStudios trié desc games_count + tie-break alpha", () => {
    const ties = [
      { id: 1, name: "Bb", slug: "bb", games_count: 10, country: null },
      { id: 2, name: "Aa", slug: "aa", games_count: 10, country: null },
      { id: 3, name: "Cc", slug: "cc", games_count: 50, country: null },
    ] as never;
    const { result } = renderHook(() => useStudiosFilter(ties, 5));
    expect(result.current.topStudios[0]?.name).toBe("Cc");
    expect(result.current.topStudios[1]?.name).toBe("Aa"); // tie → alpha
    expect(result.current.topStudios[2]?.name).toBe("Bb");
  });

  it("grouped : # bucket en tête + lettres A-Z", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    const letters = result.current.grouped.map((g) => g.letter);
    expect(letters[0]).toBe("#"); // 0verflow → #
    expect(letters).toContain("A"); // Atlus
    expect(letters).toContain("B"); // Bethesda
    expect(letters).toContain("C"); // Capcom
  });

  it("grouped : nom vide → bucket #", () => {
    const empty = [{ id: 1, name: "", slug: "x", games_count: 1 }] as never;
    const { result } = renderHook(() => useStudiosFilter(empty, 12));
    expect(result.current.grouped[0]?.letter).toBe("#");
  });

  it("showTopSection true si sorted > topCount × 1.5", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      name: `Studio ${i}`,
      slug: `s-${i}`,
      games_count: i,
    })) as never;
    const { result } = renderHook(() => useStudiosFilter(many, 12));
    // 20 > 18 → true
    expect(result.current.showTopSection).toBe(true);
  });

  it("showTopSection false si sorted ≤ topCount × 1.5", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    // 4 < 18 → false
    expect(result.current.showTopSection).toBe(false);
  });

  it("matchesSearch sur le nom", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    act(() => result.current.setSearchInput("capcom"));
    // useDeferredValue async, mais ici on a un setState qui sync
    const studio = studios[3] as { name: string; slug: string };
    expect(result.current.matchesSearch(studio as never)).toBe(true);
  });

  it("matchesSearch sur le pays", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    act(() => result.current.setSearchInput("japon"));
    const atlus = studios[1] as { name: string; slug: string };
    expect(result.current.matchesSearch(atlus as never)).toBe(true);
  });

  it("matchesSearch retourne true si pas de search", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    const studio = studios[0] as { name: string; slug: string };
    expect(result.current.matchesSearch(studio as never)).toBe(true);
  });

  it("matchesSearch false si pas de match nom ni pays", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    act(() => result.current.setSearchInput("xyzqkw"));
    const studio = studios[0] as { name: string; slug: string };
    expect(result.current.matchesSearch(studio as never)).toBe(false);
  });

  it("matchCount = sorted.length si pas de search", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    expect(result.current.matchCount).toBe(4);
  });

  it("setSearchInput met à jour searchInput", () => {
    const { result } = renderHook(() => useStudiosFilter(studios, 12));
    act(() => result.current.setSearchInput("test"));
    expect(result.current.searchInput).toBe("test");
  });

  it("matcher stable → les memos dérivés ne se recalculent pas au re-render (L4)", () => {
    // Le matcher est défini au niveau module (référence stable). Un re-render
    // avec les mêmes `items` ne doit donc PAS réinvalider les memos
    // (`sorted` / `top`) — sinon filter O(N) inutile sur 200+ studios.
    const { result, rerender } = renderHook(({ list }) => useStudiosFilter(list, 12), {
      initialProps: { list: studios },
    });
    const sortedRef = result.current.sorted;
    const topRef = result.current.topStudios;
    rerender({ list: studios });
    expect(result.current.sorted).toBe(sortedRef);
    expect(result.current.topStudios).toBe(topRef);
  });
});
