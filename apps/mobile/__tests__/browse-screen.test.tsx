/**
 * Tests écran Browse (mobile) — états loading / vide / vide+filtres / grille.
 *
 * Les enfants lourds (header sticky + filter sheet) sont mockés en no-op pour
 * isoler la logique d'état de l'écran. `@/api/queries` et `expo-router` sont
 * mockés pour piloter les données et les filtres actifs.
 */

import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/Toast";

// --- Mocks ---
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

let mockQuery: Record<string, unknown> = {};
jest.mock("@/api/queries", () => ({
  api: {
    useGamesInfinite: () => mockQuery,
  },
}));

// Enfants lourds (SearchBar / bottom sheet) hors scope de ce test.
jest.mock("@/components/browse/BrowseStickyHeader", () => ({
  BrowseStickyHeader: () => null,
}));
jest.mock("@/components/browse/FilterSheet", () => ({
  FilterSheet: () => null,
}));

import BrowseScreen from "../app/(app)/(tabs)/browse";

const SAFE_AREA_INITIAL = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function renderScreen() {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={SAFE_AREA_INITIAL}>
        <ToastProvider>{children}</ToastProvider>
      </SafeAreaProvider>
    );
  }
  return render(<BrowseScreen />, { wrapper: Wrapper });
}

const baseQuery = {
  data: undefined,
  fetchNextPage: jest.fn(),
  hasNextPage: false,
  isFetchingNextPage: false,
  isLoading: false,
  refetch: jest.fn(),
  isRefetching: false,
};

describe("BrowseScreen", () => {
  beforeEach(() => {
    mockParams = {};
    mockQuery = { ...baseQuery };
  });

  it("loading → pas d'empty state (skeleton affiché)", () => {
    mockQuery = { ...baseQuery, isLoading: true };
    renderScreen();
    expect(screen.queryByText("Aucun jeu trouvé")).toBeNull();
  });

  it("catalogue vide sans filtre → empty state 'catalogue vide'", () => {
    mockQuery = { ...baseQuery, data: { pages: [{ results: [] }] } };
    renderScreen();
    expect(screen.getByText("Aucun jeu trouvé")).toBeTruthy();
    expect(screen.getByText(/catalogue est vide/i)).toBeTruthy();
  });

  it("vide AVEC filtre actif → message filtres + bouton 'Effacer les filtres'", () => {
    mockParams = { genre: "1" };
    mockQuery = { ...baseQuery, data: { pages: [{ results: [] }] } };
    renderScreen();
    expect(screen.getByText(/autres mots-clés/i)).toBeTruthy();
    expect(screen.getByText("Effacer les filtres")).toBeTruthy();
  });

  it("données présentes → branche grille (pas d'empty state)", () => {
    mockQuery = {
      ...baseQuery,
      data: {
        pages: [
          {
            results: [
              { id: 1, name: "Hades", slug: "hades", assets: [] },
              { id: 2, name: "Celeste", slug: "celeste", assets: [] },
            ],
          },
        ],
      },
    };
    renderScreen();
    // Données non vides → la FlatList rend la grille, jamais l'EmptyState.
    expect(screen.queryByText("Aucun jeu trouvé")).toBeNull();
    expect(screen.queryByText(/catalogue est vide/i)).toBeNull();
  });
});
