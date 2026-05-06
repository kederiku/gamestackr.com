import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/Toast";
import { useBrowseFilters } from "@/lib/useBrowseFilters";

// Mock expo-router : useLocalSearchParams retourne les params qu'on contrôle
// par test via mockParams. Suffisant pour valider l'hydration.
let mockParams: { genre?: string; franchise?: string; tag?: string } = {};
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
}));

// SafeAreaProvider initial frame pour que useSafeAreaInsets fonctionne
// (le ToastProvider en dépend pour positionner les toasts).
const SAFE_AREA_INITIAL = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA_INITIAL}>
      <ToastProvider>{children}</ToastProvider>
    </SafeAreaProvider>
  );
}

describe("useBrowseFilters (mobile)", () => {
  beforeEach(() => {
    mockParams = {};
  });

  it("démarre vide quand aucun query param", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.search).toBe("");
    expect(result.current.genreIds).toEqual([]);
    expect(result.current.tagIds).toEqual([]);
    expect(result.current.franchiseId).toBeUndefined();
    expect(result.current.ordering).toBe("-created_at");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("hydrate genre / franchise / tag depuis useLocalSearchParams", () => {
    mockParams = { genre: "3", franchise: "7", tag: "11" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.genreIds).toEqual([3]);
    expect(result.current.franchiseId).toBe(7);
    expect(result.current.tagIds).toEqual([11]);
    expect(result.current.hasActiveFilters).toBe(true);
  });

  it("appelle onParamsHydrated quand un NOUVEAU genre arrive depuis l'URL après mount", () => {
    // Mount sans genre — état initial vide, onHydrate pas encore appelé.
    const onHydrate = jest.fn();
    const { rerender } = renderHook(() => useBrowseFilters({ onParamsHydrated: onHydrate }), {
      wrapper,
    });
    expect(onHydrate).not.toHaveBeenCalled();

    // Simulation : user clique un chip depuis la fiche détail, expo-router
    // push /browse?genre=5 → params changent → useEffect détecte le delta
    // et déclenche onHydrate.
    mockParams = { genre: "5" };
    rerender({});
    expect(onHydrate).toHaveBeenCalled();
  });

  it("toggleGenre ajoute / retire l'id", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => result.current.toggleGenre(5));
    expect(result.current.genreIds).toEqual([5]);
    act(() => result.current.toggleGenre(8));
    expect(result.current.genreIds).toEqual([5, 8]);
    act(() => result.current.toggleGenre(5));
    expect(result.current.genreIds).toEqual([8]);
  });

  it("toggleOrdering bascule entre -created_at et name", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.ordering).toBe("-created_at");
    act(() => result.current.toggleOrdering());
    expect(result.current.ordering).toBe("name");
    act(() => result.current.toggleOrdering());
    expect(result.current.ordering).toBe("-created_at");
  });

  it("clearAllFilters réinitialise tout", () => {
    mockParams = { genre: "3", franchise: "7", tag: "11" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.hasActiveFilters).toBe(true);
    act(() => result.current.clearAllFilters());
    expect(result.current.genreIds).toEqual([]);
    expect(result.current.franchiseId).toBeUndefined();
    expect(result.current.tagIds).toEqual([]);
    expect(result.current.search).toBe("");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("ignore les query params invalides", () => {
    mockParams = { genre: "abc", franchise: "", tag: "42" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.genreIds).toEqual([]);
    expect(result.current.franchiseId).toBeUndefined();
    expect(result.current.tagIds).toEqual([42]);
  });

  it("pending part de applied et accumule sans toucher applied", () => {
    mockParams = { genre: "1" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.pending.genreIds).toEqual([1]);
    act(() => result.current.togglePendingGenre(2));
    expect(result.current.pending.genreIds).toEqual([1, 2]);
    expect(result.current.applied.genreIds).toEqual([1]);
    expect(result.current.hasPendingChanges).toBe(true);
  });

  it("apply() pousse pending vers applied", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => {
      result.current.togglePendingGenre(7);
      result.current.togglePendingPlatform(3);
    });
    act(() => result.current.apply());
    expect(result.current.applied.genreIds).toEqual([7]);
    expect(result.current.applied.platformIds).toEqual([3]);
    expect(result.current.hasPendingChanges).toBe(false);
  });

  it("removeOne retire LIVE un id de applied", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => {
      result.current.togglePendingGenre(1);
      result.current.togglePendingGenre(2);
      result.current.togglePendingGenre(3);
    });
    act(() => result.current.apply());
    expect(result.current.applied.genreIds).toEqual([1, 2, 3]);
    act(() => result.current.removeOne("genre", 2));
    expect(result.current.applied.genreIds).toEqual([1, 3]);
  });

  it("removeOne efface une plage d'années (year supprime min ET max)", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => result.current.setPendingYearRange({ min: 2015, max: 2020 }));
    act(() => result.current.apply());
    expect(result.current.applied.yearMin).toBe(2015);
    expect(result.current.applied.yearMax).toBe(2020);
    act(() => result.current.removeOne("year"));
    expect(result.current.applied.yearMin).toBeUndefined();
    expect(result.current.applied.yearMax).toBeUndefined();
  });

  it("setOrdering pousse live l'ordering", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => result.current.setOrdering("first_release_year"));
    expect(result.current.applied.ordering).toBe("first_release_year");
  });

  it("syncPendingFromApplied réinitialise les modifs en cours", () => {
    mockParams = { genre: "1" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => result.current.togglePendingGenre(99));
    expect(result.current.pending.genreIds).toEqual([1, 99]);
    act(() => result.current.syncPendingFromApplied());
    expect(result.current.pending.genreIds).toEqual([1]);
    expect(result.current.hasPendingChanges).toBe(false);
  });
});
