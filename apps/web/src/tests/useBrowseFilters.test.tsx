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
});
