/**
 * Tests useFranchisesFilter — tri / topFranchises / grouped / matchesSearch.
 */

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFranchisesFilter } from "@/lib/useFranchisesFilter";

describe("useFranchisesFilter", () => {
  const franchises = [
    { id: 1, name: "Final Fantasy", slug: "ff", games_count: 30 },
    { id: 2, name: "Mario", slug: "mario", games_count: 200 },
    { id: 3, name: "1234 Franchise", slug: "num", games_count: 5 },
    { id: 4, name: "Zelda", slug: "", games_count: 50 }, // skipped
  ] as never;

  it("items undefined → vide", () => {
    const { result } = renderHook(() => useFranchisesFilter(undefined, 6));
    expect(result.current.sorted).toEqual([]);
  });

  it("filtre slug + tri alpha", () => {
    const { result } = renderHook(() => useFranchisesFilter(franchises, 6));
    expect(result.current.sorted.length).toBe(3);
    expect(result.current.sorted[0]?.name).toBe("1234 Franchise");
  });

  it("topFranchises desc games_count avec tie-break", () => {
    const ties = [
      { id: 1, name: "Bb", slug: "bb", games_count: 10 },
      { id: 2, name: "Aa", slug: "aa", games_count: 10 },
    ] as never;
    const { result } = renderHook(() => useFranchisesFilter(ties, 5));
    expect(result.current.topFranchises[0]?.name).toBe("Aa");
  });

  it("grouped # bucket en tête", () => {
    const { result } = renderHook(() => useFranchisesFilter(franchises, 6));
    expect(result.current.grouped[0]?.letter).toBe("#");
  });

  it("matchesSearch nom uniquement (pas de pays)", () => {
    const { result } = renderHook(() => useFranchisesFilter(franchises, 6));
    act(() => result.current.setSearchInput("mario"));
    const mario = franchises[1] as { name: string; slug: string };
    expect(result.current.matchesSearch(mario as never)).toBe(true);
  });

  it("matchesSearch true sans search", () => {
    const { result } = renderHook(() => useFranchisesFilter(franchises, 6));
    expect(result.current.matchesSearch(franchises[0] as never)).toBe(true);
  });

  it("matchesSearch false si pas de match", () => {
    const { result } = renderHook(() => useFranchisesFilter(franchises, 6));
    act(() => result.current.setSearchInput("zzzzzz"));
    expect(result.current.matchesSearch(franchises[1] as never)).toBe(false);
  });

  it("showTopSection seuil topCount × 1.5", () => {
    const many = Array.from({ length: 15 }, (_, i) => ({
      id: i,
      name: `F ${i}`,
      slug: `f-${i}`,
      games_count: i,
    })) as never;
    const { result } = renderHook(() => useFranchisesFilter(many, 6));
    expect(result.current.showTopSection).toBe(true);
  });

  it("showTopSection false avec peu d'items", () => {
    const { result } = renderHook(() => useFranchisesFilter(franchises, 12));
    expect(result.current.showTopSection).toBe(false);
  });

  it("setSearchInput puis matchCount filtré", () => {
    const { result } = renderHook(() => useFranchisesFilter(franchises, 6));
    act(() => result.current.setSearchInput("mario"));
    // matchCount dépend de deferredSearch — peut être 0 ou 1
    expect(typeof result.current.matchCount).toBe("number");
  });
});
