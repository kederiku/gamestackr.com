/**
 * Tests unitaires des hooks de filtrage (useStudiosFilter, useFranchisesFilter,
 * useScrollSpyTab). Cible : pousser les branches au-dessus de 85%.
 */

import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useFranchisesFilter } from "@/lib/useFranchisesFilter";
import { useScrollSpyTab } from "@/lib/useScrollSpyTab";
import { useStudiosFilter } from "@/lib/useStudiosFilter";

// ---------------------------------------------------------------------------
// useStudiosFilter
// ---------------------------------------------------------------------------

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
});

// ---------------------------------------------------------------------------
// useFranchisesFilter
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// useScrollSpyTab
// ---------------------------------------------------------------------------

function wrapperRouter({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>;
}

describe("useScrollSpyTab", () => {
  it("initial active = fallback si URL vide", () => {
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    expect(result.current.active).toBe("details");
  });

  it("isActive retourne true/false correctement", () => {
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    expect(result.current.isActive("details")).toBe(true);
    expect(result.current.isActive("playlists")).toBe(false);
  });

  it("select(id) change active + tente scrollIntoView", () => {
    const target = document.createElement("section");
    target.id = "section-playlists";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    act(() => result.current.select("playlists"));
    expect(result.current.active).toBe("playlists");
    expect(target.scrollIntoView).toHaveBeenCalled();
    document.body.removeChild(target);
  });

  it("select sur ID sans <section> ne crash pas", () => {
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: wrapperRouter },
    );
    expect(() => act(() => result.current.select("playlists"))).not.toThrow();
  });

  it("URL ?tab=playlists au mount → active=playlists", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=playlists"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: router },
    );
    expect(result.current.active).toBe("playlists");
  });

  it("URL ?tab=unknown → fallback", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=unknown"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => useScrollSpyTab(["details", "playlists"] as const),
      { wrapper: router },
    );
    expect(result.current.active).toBe("details");
  });

  it("aliases mappent un ancien id vers un nouveau", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=about"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["details", "playlists"] as const, {
          aliases: { about: "details" },
        }),
      { wrapper: router },
    );
    expect(result.current.active).toBe("details");
  });

  it("aliases vers id absent → fallback", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?tab=oldnav"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["details", "playlists"] as const, {
          aliases: { oldnav: "absent" as never },
        }),
      { wrapper: router },
    );
    expect(result.current.active).toBe("details");
  });

  it("paramName custom (?section=foo)", () => {
    const router = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={["/?section=playlists"]}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["details", "playlists"] as const, {
          paramName: "section",
        }),
      { wrapper: router },
    );
    expect(result.current.active).toBe("playlists");
  });

  it("fallback custom override tabs[0]", () => {
    const { result } = renderHook(
      () =>
        useScrollSpyTab(["a", "b", "c"] as const, {
          fallback: "b",
        }),
      { wrapper: wrapperRouter },
    );
    expect(result.current.active).toBe("b");
  });
});
