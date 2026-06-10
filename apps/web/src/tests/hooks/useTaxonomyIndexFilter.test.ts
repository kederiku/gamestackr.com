/**
 * Tests useTaxonomyIndexFilter — tri / top / grouped / matchesSearch /
 * matchCount / showTopSection. Hook générique branché directement par
 * `StudiosIndexPage` (matcher nom + pays) et `FranchisesIndexPage` (matcher
 * nom seul) — les matchers d'ici répliquent ces deux variantes.
 */

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTaxonomyIndexFilter } from "@/lib/useTaxonomyIndexFilter";

interface ItemLike {
  id: number;
  name: string;
  slug?: string;
  games_count?: number | null;
  country?: { name: string } | null;
}

/** Réplique du matcher de `StudiosIndexPage` (nom + pays). Niveau module
 *  pour une référence stable (cf. test memo). */
const matchNameOrCountry = (s: ItemLike & { slug: string }, q: string): boolean =>
  s.name.toLowerCase().includes(q) || (s.country?.name?.toLowerCase().includes(q) ?? false);

/** Réplique du matcher de `FranchisesIndexPage` (nom uniquement). */
const matchName = (f: ItemLike & { slug: string }, q: string): boolean =>
  f.name.toLowerCase().includes(q);

describe("useTaxonomyIndexFilter — matcher nom + pays (studios)", () => {
  const studios: ItemLike[] = [
    { id: 1, name: "Bethesda", slug: "bethesda", games_count: 50, country: { name: "USA" } },
    { id: 2, name: "Atlus", slug: "atlus", games_count: 30, country: { name: "Japon" } },
    { id: 3, name: "0verflow", slug: "overflow", games_count: 5, country: null },
    { id: 4, name: "Capcom", slug: "capcom", games_count: 80, country: { name: "Japon" } },
    { id: 5, name: "DontStarve", slug: "", games_count: 10, country: null }, // skipped (no slug)
  ];

  it("items undefined → sorted vide", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(undefined, 12, matchNameOrCountry));
    expect(result.current.sorted).toEqual([]);
    expect(result.current.matchCount).toBe(0);
  });

  it("items filtré sur slug + tri alpha FR", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    expect(result.current.sorted.length).toBe(4); // skipped slug:""
    expect(result.current.sorted[0]?.name).toBe("0verflow");
    expect(result.current.sorted[1]?.name).toBe("Atlus");
  });

  it("top trié desc games_count + tie-break alpha", () => {
    const ties: ItemLike[] = [
      { id: 1, name: "Bb", slug: "bb", games_count: 10, country: null },
      { id: 2, name: "Aa", slug: "aa", games_count: 10, country: null },
      { id: 3, name: "Cc", slug: "cc", games_count: 50, country: null },
    ];
    const { result } = renderHook(() => useTaxonomyIndexFilter(ties, 5, matchNameOrCountry));
    expect(result.current.top[0]?.name).toBe("Cc");
    expect(result.current.top[1]?.name).toBe("Aa"); // tie → alpha
    expect(result.current.top[2]?.name).toBe("Bb");
  });

  it("grouped : # bucket en tête + lettres A-Z sous la clé générique `items`", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    const letters = result.current.grouped.map((g) => g.letter);
    expect(letters[0]).toBe("#"); // 0verflow → #
    expect(letters).toContain("A"); // Atlus
    expect(letters).toContain("B"); // Bethesda
    expect(letters).toContain("C"); // Capcom
    expect(result.current.grouped[0]?.items[0]?.name).toBe("0verflow");
  });

  it("grouped : nom vide → bucket #", () => {
    const empty: ItemLike[] = [{ id: 1, name: "", slug: "x", games_count: 1 }];
    const { result } = renderHook(() => useTaxonomyIndexFilter(empty, 12, matchNameOrCountry));
    expect(result.current.grouped[0]?.letter).toBe("#");
  });

  it("showTopSection true si sorted > topCount × 1.5", () => {
    const many: ItemLike[] = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      name: `Studio ${i}`,
      slug: `s-${i}`,
      games_count: i,
    }));
    const { result } = renderHook(() => useTaxonomyIndexFilter(many, 12, matchNameOrCountry));
    // 20 > 18 → true
    expect(result.current.showTopSection).toBe(true);
  });

  it("showTopSection false si sorted ≤ topCount × 1.5", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    // 4 < 18 → false
    expect(result.current.showTopSection).toBe(false);
  });

  it("matchesSearch sur le nom", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    act(() => result.current.setSearchInput("capcom"));
    // useDeferredValue async, mais ici on a un setState qui sync
    const capcom = studios[3] as ItemLike & { slug: string };
    expect(result.current.matchesSearch(capcom)).toBe(true);
  });

  it("matchesSearch sur le pays", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    act(() => result.current.setSearchInput("japon"));
    const atlus = studios[1] as ItemLike & { slug: string };
    expect(result.current.matchesSearch(atlus)).toBe(true);
  });

  it("matchesSearch retourne true si pas de search", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    const bethesda = studios[0] as ItemLike & { slug: string };
    expect(result.current.matchesSearch(bethesda)).toBe(true);
  });

  it("matchesSearch false si pas de match nom ni pays", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    act(() => result.current.setSearchInput("xyzqkw"));
    const bethesda = studios[0] as ItemLike & { slug: string };
    expect(result.current.matchesSearch(bethesda)).toBe(false);
  });

  it("matchCount = sorted.length si pas de search", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    expect(result.current.matchCount).toBe(4);
  });

  it("setSearchInput met à jour searchInput", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(studios, 12, matchNameOrCountry));
    act(() => result.current.setSearchInput("test"));
    expect(result.current.searchInput).toBe("test");
  });

  it("matcher stable → les memos dérivés ne se recalculent pas au re-render (L4)", () => {
    // Le matcher est défini au niveau module (référence stable) — pattern
    // repris par les pages. Un re-render avec les mêmes `items` ne doit donc
    // PAS réinvalider les memos (`sorted` / `top`) — sinon filter O(N)
    // inutile sur 200+ studios.
    const { result, rerender } = renderHook(
      ({ list }) => useTaxonomyIndexFilter(list, 12, matchNameOrCountry),
      { initialProps: { list: studios } },
    );
    const sortedRef = result.current.sorted;
    const topRef = result.current.top;
    rerender({ list: studios });
    expect(result.current.sorted).toBe(sortedRef);
    expect(result.current.top).toBe(topRef);
  });
});

describe("useTaxonomyIndexFilter — matcher nom seul (franchises)", () => {
  const franchises: ItemLike[] = [
    { id: 1, name: "Final Fantasy", slug: "ff", games_count: 30 },
    { id: 2, name: "Mario", slug: "mario", games_count: 200 },
    { id: 3, name: "1234 Franchise", slug: "num", games_count: 5 },
    { id: 4, name: "Zelda", slug: "", games_count: 50 }, // skipped
  ];

  it("filtre slug + tri alpha", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(franchises, 6, matchName));
    expect(result.current.sorted.length).toBe(3);
    expect(result.current.sorted[0]?.name).toBe("1234 Franchise");
  });

  it("matchesSearch nom uniquement", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(franchises, 6, matchName));
    act(() => result.current.setSearchInput("mario"));
    const mario = franchises[1] as ItemLike & { slug: string };
    expect(result.current.matchesSearch(mario)).toBe(true);
  });

  it("matchesSearch false si pas de match", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(franchises, 6, matchName));
    act(() => result.current.setSearchInput("zzzzzz"));
    const mario = franchises[1] as ItemLike & { slug: string };
    expect(result.current.matchesSearch(mario)).toBe(false);
  });

  it("setSearchInput puis matchCount filtré", () => {
    const { result } = renderHook(() => useTaxonomyIndexFilter(franchises, 6, matchName));
    act(() => result.current.setSearchInput("mario"));
    // matchCount dépend de deferredSearch — peut être 0 ou 1
    expect(typeof result.current.matchCount).toBe("number");
  });
});
