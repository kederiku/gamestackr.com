import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { useBrowseFilters } from "@/lib/useBrowseFilters";

// sonner.toast est appelé dans clearAllFilters → on stub pour ne pas
// dépendre du DOM <Toaster /> dans les tests unitaires du hook.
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
    expect(result.current.genreIds).toEqual([]);
    expect(result.current.tagIds).toEqual([]);
    expect(result.current.franchiseId).toBeUndefined();
    expect(result.current.ordering).toBe("-created_at");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("hydrate genre / franchise / tag depuis les query params", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=3&franchise=7&tag=11"),
    });
    expect(result.current.genreIds).toEqual([3]);
    expect(result.current.franchiseId).toBe(7);
    expect(result.current.tagIds).toEqual([11]);
    expect(result.current.hasActiveFilters).toBe(true);
  });

  it("toggle genre ajoute / retire l'id", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper: wrapper() });
    act(() => result.current.toggleGenre(5));
    expect(result.current.genreIds).toEqual([5]);
    act(() => result.current.toggleGenre(8));
    expect(result.current.genreIds).toEqual([5, 8]);
    act(() => result.current.toggleGenre(5));
    expect(result.current.genreIds).toEqual([8]);
  });

  it("toggleOrdering bascule entre -created_at et name", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper: wrapper() });
    expect(result.current.ordering).toBe("-created_at");
    act(() => result.current.toggleOrdering());
    expect(result.current.ordering).toBe("name");
    act(() => result.current.toggleOrdering());
    expect(result.current.ordering).toBe("-created_at");
  });

  it("clearAllFilters réinitialise tout", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=3&franchise=7&tag=11"),
    });
    expect(result.current.hasActiveFilters).toBe(true);
    act(() => result.current.clearAllFilters());
    expect(result.current.genreIds).toEqual([]);
    expect(result.current.franchiseId).toBeUndefined();
    expect(result.current.tagIds).toEqual([]);
    expect(result.current.search).toBe("");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("ignore les query params invalides", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=abc&franchise=&tag=42"),
    });
    expect(result.current.genreIds).toEqual([]);
    expect(result.current.franchiseId).toBeUndefined();
    expect(result.current.tagIds).toEqual([42]);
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

  it("pending part de applied et accumule les toggles sans pousser à l'URL", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=1"),
    });
    expect(result.current.pending.genreIds).toEqual([1]);
    act(() => result.current.togglePendingGenre(2));
    expect(result.current.pending.genreIds).toEqual([1, 2]);
    // applied n'a pas bougé tant qu'on n'a pas appelé apply()
    expect(result.current.applied.genreIds).toEqual([1]);
    expect(result.current.hasPendingChanges).toBe(true);
  });

  it("apply() pousse pending → URL et synchronise applied", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse"),
    });
    act(() => {
      result.current.togglePendingGenre(7);
      result.current.togglePendingPlatform(3);
    });
    act(() => result.current.apply());
    expect(result.current.applied.genreIds).toEqual([7]);
    expect(result.current.applied.platformIds).toEqual([3]);
    expect(result.current.hasPendingChanges).toBe(false);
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

  it("syncPendingFromApplied réinitialise le drawer après une nav externe", () => {
    const { result } = renderHook(() => useBrowseFilters(), {
      wrapper: wrapper("/browse?genre=1"),
    });
    act(() => result.current.togglePendingGenre(99));
    expect(result.current.pending.genreIds).toEqual([1, 99]);
    act(() => result.current.syncPendingFromApplied());
    expect(result.current.pending.genreIds).toEqual([1]);
    expect(result.current.hasPendingChanges).toBe(false);
  });
});
