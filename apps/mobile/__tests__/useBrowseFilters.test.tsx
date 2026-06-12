import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/Toast";
import { useBrowseFilters } from "@/lib/useBrowseFilters";
import { SAFE_AREA_METRICS } from "./test-utils";

// Mock expo-router : useLocalSearchParams retourne les params qu'on contrôle
// par test via mockParams (string CSV ou string[] pour les params répétés).
// Suffisant pour valider l'hydration.
let mockParams: Record<string, string | string[]> = {};
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
}));

// SafeAreaProvider requis : useSafeAreaInsets est consommé par ToastProvider.
function wrapper({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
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
    expect(result.current.applied.genreIds).toEqual([]);
    expect(result.current.applied.tagIds).toEqual([]);
    expect(result.current.applied.franchiseId).toBeUndefined();
    expect(result.current.applied.ordering).toBe("-created_at");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("hydrate genre / franchise / tag depuis useLocalSearchParams", () => {
    mockParams = { genre: "3", franchise: "7", tag: "11" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.applied.genreIds).toEqual([3]);
    expect(result.current.applied.franchiseId).toBe(7);
    expect(result.current.applied.tagIds).toEqual([11]);
    expect(result.current.hasActiveFilters).toBe(true);
  });

  it("hydrate les multi-valeurs CSV (?genre=1,2) — parité readApplied web", () => {
    mockParams = { genre: "1,2", tag: "3,4", studio: "5,6", platform: "7,8" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.applied.genreIds).toEqual([1, 2]);
    expect(result.current.applied.tagIds).toEqual([3, 4]);
    expect(result.current.applied.studioIds).toEqual([5, 6]);
    expect(result.current.applied.platformIds).toEqual([7, 8]);
    expect(result.current.hasActiveFilters).toBe(true);
  });

  it("hydrate les params répétés (?genre=1&genre=2 → string[] expo-router)", () => {
    mockParams = { genre: ["1", "2"], tag: ["11"] };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.applied.genreIds).toEqual([1, 2]);
    expect(result.current.applied.tagIds).toEqual([11]);
  });

  it("hydrate platform / year_min / year_max / ordering depuis l'URL", () => {
    mockParams = { platform: "3", year_min: "2010", year_max: "2020", ordering: "name" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.applied.platformIds).toEqual([3]);
    expect(result.current.applied.yearMin).toBe(2010);
    expect(result.current.applied.yearMax).toBe(2020);
    expect(result.current.applied.ordering).toBe("name");
    // Et alimente bien les filtres prêts pour useGamesInfinite.
    expect(result.current.filters.platforms).toEqual([3]);
    expect(result.current.filters.year_min).toBe(2010);
    expect(result.current.filters.year_max).toBe(2020);
    expect(result.current.filters.ordering).toBe("name");
  });

  it("ordering invalide depuis l'URL → fallback sur le tri par défaut", () => {
    mockParams = { ordering: "DROP TABLE games" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.applied.ordering).toBe("-created_at");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("ré-hydrate quand un param multi-valeurs change VRAIMENT après mount", () => {
    const onHydrate = jest.fn();
    const { result, rerender } = renderHook(
      () => useBrowseFilters({ onParamsHydrated: onHydrate }),
      { wrapper },
    );
    expect(onHydrate).not.toHaveBeenCalled();

    mockParams = { platform: "4,5", year_min: "2015" };
    rerender({});
    expect(result.current.applied.platformIds).toEqual([4, 5]);
    expect(result.current.applied.yearMin).toBe(2015);
    expect(onHydrate).toHaveBeenCalled();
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

  it("clearAll réinitialise tout", () => {
    mockParams = { genre: "3", franchise: "7", tag: "11" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.hasActiveFilters).toBe(true);
    act(() => result.current.clearAll());
    expect(result.current.applied.genreIds).toEqual([]);
    expect(result.current.applied.franchiseId).toBeUndefined();
    expect(result.current.applied.tagIds).toEqual([]);
    expect(result.current.search).toBe("");
    expect(result.current.hasActiveFilters).toBe(false);
  });

  it("ignore les query params invalides", () => {
    mockParams = { genre: "abc", franchise: "", tag: "42" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.applied.genreIds).toEqual([]);
    expect(result.current.applied.franchiseId).toBeUndefined();
    expect(result.current.applied.tagIds).toEqual([42]);
  });

  it("toggleGenre ajoute / retire l'id LIVE dans applied", () => {
    mockParams = { genre: "1" };
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    expect(result.current.applied.genreIds).toEqual([1]);
    act(() => result.current.toggleGenre(2));
    expect(result.current.applied.genreIds).toEqual([1, 2]);
    act(() => result.current.toggleGenre(1));
    expect(result.current.applied.genreIds).toEqual([2]);
  });

  it("togglePlatform et toggleStudio écrivent live dans applied", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => {
      result.current.togglePlatform(3);
      result.current.toggleStudio(42);
    });
    expect(result.current.applied.platformIds).toEqual([3]);
    expect(result.current.applied.studioIds).toEqual([42]);
  });

  it("removeOne retire LIVE un id de applied", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => {
      result.current.toggleGenre(1);
      result.current.toggleGenre(2);
      result.current.toggleGenre(3);
    });
    expect(result.current.applied.genreIds).toEqual([1, 2, 3]);
    act(() => result.current.removeOne("genre", 2));
    expect(result.current.applied.genreIds).toEqual([1, 3]);
  });

  it("removeOne efface une plage d'années (year supprime min ET max)", () => {
    const { result } = renderHook(() => useBrowseFilters(), { wrapper });
    act(() => result.current.setYearRange({ min: 2015, max: 2020 }));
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
});
