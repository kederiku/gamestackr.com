import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useBrowseFilters } from "@/lib/useBrowseFilters";

// sonner.toast est appelé dans clearAll → on stub pour ne pas dépendre du
// DOM <Toaster /> dans les tests unitaires du hook.
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function wrapper(initialPath = "/browse") {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[initialPath]}>{children}</MemoryRouter>
  );
}

describe("useBrowseFilters", () => {
  it("démarre vide quand aucun query param n'est présent", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper: wrapper() });
    expect(result.current.search).toBe("");
    expect(result.current.applied.genreIds).toEqual([]);
    expect(result.current.applied.tagIds).toEqual([]);
    expect(result.current.applied.franchiseId).toBeUndefined();
    expect(result.current.applied.ordering).toBe("-created_at");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("hydrate genre / franchise / tag depuis les query params", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=3&franchise=7&tag=11"),
    });
    expect(result.current.applied.genreIds).toEqual([3]);
    expect(result.current.applied.franchiseId).toBe(7);
    expect(result.current.applied.tagIds).toEqual([11]);
    expect(result.current.hasActiveFilters).toBe(true);
  });

  it("clearAll réinitialise tout", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=3&franchise=7&tag=11"),
    });
    expect(result.current.hasActiveFilters).toBe(true);
    act(() => result.current.clearAll());
    expect(result.current.applied.genreIds).toEqual([]);
    expect(result.current.applied.franchiseId).toBeUndefined();
    expect(result.current.applied.tagIds).toEqual([]);
    expect(result.current.search).toBe("");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("ignore les query params invalides", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=abc&franchise=&tag=42"),
    });
    expect(result.current.applied.genreIds).toEqual([]);
    expect(result.current.applied.franchiseId).toBeUndefined();
    expect(result.current.applied.tagIds).toEqual([42]);
  });

  it("hydrate les filtres multi-valeurs comma-séparés (genre=1,2,3)", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=1,2,3&platform=4,5"),
    });
    expect(result.current.applied.genreIds).toEqual([1, 2, 3]);
    expect(result.current.applied.platformIds).toEqual([4, 5]);
  });

  it("hydrate year_min / year_max", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?year_min=2015&year_max=2024"),
    });
    expect(result.current.applied.yearMin).toBe(2015);
    expect(result.current.applied.yearMax).toBe(2024);
    expect(result.current.hasActiveFilters).toBe(true);
  });

  it("hydrate les studios (mappés sur companies dans filters)", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?studio=42,43"),
    });
    expect(result.current.applied.studioIds).toEqual([42, 43]);
    expect(result.current.filters.companies).toEqual([42, 43]);
  });

  it("toggleGenre ajoute / retire l'id LIVE dans l'URL", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=1"),
    });
    expect(result.current.applied.genreIds).toEqual([1]);
    act(() => result.current.toggleGenre(2));
    expect(result.current.applied.genreIds).toEqual([1, 2]);
    act(() => result.current.toggleGenre(1));
    expect(result.current.applied.genreIds).toEqual([2]);
  });

  it("togglePlatform et toggleStudio écrivent live dans applied", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse"),
    });
    // Un act() par toggle : setSearchParams ne batch pas les function
    // updaters comme setState le ferait, ce qui n'est pas un problème en
    // UX réelle (un click déclenche render avant le suivant).
    act(() => result.current.togglePlatform(3));
    act(() => result.current.toggleStudio(42));
    expect(result.current.applied.platformIds).toEqual([3]);
    expect(result.current.applied.studioIds).toEqual([42]);
  });

  it("setYearRange pousse live les bornes dans applied", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse"),
    });
    act(() => result.current.setYearRange({ min: 2015, max: 2024 }));
    expect(result.current.applied.yearMin).toBe(2015);
    expect(result.current.applied.yearMax).toBe(2024);
  });

  it("removeOne retire LIVE un id depuis applied (sans buffer)", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=1,2,3"),
    });
    act(() => result.current.removeOne("genre", 2));
    expect(result.current.applied.genreIds).toEqual([1, 3]);
  });

  it("removeOne efface une borne d'année (year supprime min ET max)", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?year_min=2015&year_max=2020"),
    });
    act(() => result.current.removeOne("year"));
    expect(result.current.applied.yearMin).toBeUndefined();
    expect(result.current.applied.yearMax).toBeUndefined();
  });

  it("setOrdering pousse live l'ordering vers l'URL", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse"),
    });
    act(() => result.current.setOrdering("first_release_year"));
    expect(result.current.applied.ordering).toBe("first_release_year");
  });
});
