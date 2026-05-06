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
    const { rerender } = renderHook(
      () => useBrowseFilters({ onParamsHydrated: onHydrate }),
      { wrapper },
    );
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
});
