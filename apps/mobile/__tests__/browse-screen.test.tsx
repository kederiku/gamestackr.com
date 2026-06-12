/**
 * Tests écran Browse (mobile) — états loading / vide / vide+filtres / erreur /
 * grille / liste + rows découverte (« Vous regardiez » / « Découvrir »).
 *
 * Les enfants lourds (header sticky + filter sheet) sont mockés en no-op pour
 * isoler la logique d'état de l'écran. `@/api/queries` et `expo-router` sont
 * mockés pour piloter les données et les filtres actifs.
 *
 * Gap #82 : ajout d'assertions positives (Hades/Celeste rendus), skeleton en
 * loading, déclenchement de fetchNextPage via onEndReached, bouton « Effacer
 * les filtres » + clearAll.
 * Parité C2 : état d'erreur réseau + Réessayer, mode liste (GameCardList avec
 * année/catégorie/statut), rows découverte gatées par les filtres actifs.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/Toast";
import { useRecentlyViewedStore } from "@/lib/useRecentlyViewed";
import { useDisplayPrefsStore } from "@/prefs/store";

// --- Mocks ---
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

// Chip (row « Découvrir ») consomme LinearGradient au niveau module.
jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) => children ?? null,
}));

let mockFetchNextPage: jest.Mock;
let mockRefetch: jest.Mock;
let mockQuery: Record<string, unknown> = {};
jest.mock("@/api/queries", () => ({
  api: {
    useGamesInfinite: () => mockQuery,
    // GameCardGrid / GameCardList (rendus réels ici) appellent usePrefetchGame.
    usePrefetchGame: () => jest.fn(),
  },
}));

// Enfants lourds (SearchBar / bottom sheet) hors scope de ce test.
jest.mock("@/components/browse/BrowseStickyHeader", () => ({
  BrowseStickyHeader: () => null,
}));
jest.mock("@/components/browse/FilterSheet", () => ({
  FilterSheet: () => null,
}));

// Skeleton : rendu comme View avec testID pour que le test puisse le détecter
// (le Skeleton réel est un composant animé sans testID/accessibilityRole).
jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return {
    Skeleton: (props: Record<string, unknown>) => <View testID="skeleton-block" {...props} />,
  };
});

import BrowseScreen from "../app/(app)/(tabs)/browse";
import { SAFE_AREA_METRICS } from "./test-utils";

function renderScreen() {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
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
  isError: false,
  refetch: jest.fn(),
  isRefetching: false,
};

const GAME_PAGES = {
  pages: [
    {
      results: [
        { id: 1, name: "Hades", slug: "hades", assets: [] },
        { id: 2, name: "Celeste", slug: "celeste", assets: [] },
      ],
    },
  ],
};

/** Page unique avec un jeu riche (année + catégorie + statut + genres +
 *  plateformes) pour les assertions des modes grille/liste. */
const RICH_GAME_PAGES = {
  pages: [
    {
      results: [
        {
          id: 3,
          name: "Hades II",
          slug: "hades-ii",
          assets: [],
          first_release_year: 2024,
          category: "DLC",
          status: "EARLY_ACCESS",
          genres: [{ id: 1, name: "Action" }],
          platforms: ["PC"],
        },
      ],
    },
  ],
};

describe("BrowseScreen", () => {
  beforeEach(() => {
    mockParams = {};
    mockFetchNextPage = jest.fn().mockResolvedValue(undefined);
    mockRefetch = jest.fn().mockResolvedValue(undefined);
    mockQuery = {
      ...baseQuery,
      fetchNextPage: mockFetchNextPage,
      refetch: mockRefetch,
    };
    // Stores partagés : reset entre les tests (mode grille par défaut,
    // historique « Vous regardiez » vide mais hydraté — pas de read async).
    useDisplayPrefsStore.setState({ browseViewMode: "grid" });
    useRecentlyViewedStore.setState({ items: [], hydrated: true });
  });

  it("loading → skeleton affiché (pas d'empty state)", () => {
    mockQuery = { ...mockQuery, isLoading: true };
    renderScreen();
    // Pas de message d'erreur/vide
    expect(screen.queryByText("Aucun jeu trouvé")).toBeNull();
    // Les blocs skeleton sont rendus
    expect(screen.getAllByTestId("skeleton-block").length).toBeGreaterThan(0);
  });

  it("catalogue vide sans filtre → empty state 'catalogue vide'", () => {
    mockQuery = { ...mockQuery, data: { pages: [{ results: [] }] } };
    renderScreen();
    expect(screen.getByText("Aucun jeu trouvé")).toBeTruthy();
    expect(screen.getByText(/catalogue est vide/i)).toBeTruthy();
  });

  it("vide AVEC filtre actif → message filtres + bouton 'Effacer les filtres'", () => {
    mockParams = { genre: "1" };
    mockQuery = { ...mockQuery, data: { pages: [{ results: [] }] } };
    renderScreen();
    expect(screen.getByText(/autres mots-clés/i)).toBeTruthy();
    expect(screen.getByText("Effacer les filtres")).toBeTruthy();
  });

  it("erreur réseau → empty state 'Erreur de chargement' (pas 'Aucun jeu trouvé')", () => {
    mockQuery = { ...mockQuery, isError: true };
    renderScreen();
    expect(screen.getByText("Erreur de chargement")).toBeTruthy();
    expect(screen.queryByText("Aucun jeu trouvé")).toBeNull();
  });

  it("erreur réseau → bouton 'Réessayer' relance refetch", () => {
    mockQuery = { ...mockQuery, isError: true };
    renderScreen();
    fireEvent.press(screen.getByText("Réessayer"));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it("données présentes → Hades et Celeste sont effectivement rendus", () => {
    mockQuery = { ...mockQuery, data: GAME_PAGES };
    renderScreen();
    // Assertions positives : les noms des jeux doivent être visibles.
    // getAllByText car GameCard rend le nom dans le Text ET dans l'accessibilityLabel.
    expect(screen.getAllByText("Hades").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Celeste").length).toBeGreaterThan(0);
    // Pas d'empty state
    expect(screen.queryByText("Aucun jeu trouvé")).toBeNull();
    expect(screen.queryByText(/catalogue est vide/i)).toBeNull();
  });

  it("mode grille → year + category passés à la card (strip + chip rendus)", () => {
    mockQuery = { ...mockQuery, data: RICH_GAME_PAGES };
    renderScreen();
    expect(screen.getByText("2024")).toBeTruthy();
    expect(screen.getByText("DLC")).toBeTruthy();
  });

  it("mode liste → GameCardList rend année, catégorie et badge statut permanent", () => {
    useDisplayPrefsStore.setState({ browseViewMode: "list" });
    mockQuery = { ...mockQuery, data: RICH_GAME_PAGES };
    renderScreen();
    expect(screen.getAllByText("Hades II").length).toBeGreaterThan(0);
    // Meta line « 2024 · Action »
    expect(screen.getByText(/2024/)).toBeTruthy();
    // Eyebrow catégorie
    expect(screen.getByText("DLC")).toBeTruthy();
    // Badge statut TOUJOURS visible (pas de hover en touch)
    expect(screen.getByText("Accès anticipé")).toBeTruthy();
    // Mini-chip plateforme
    expect(screen.getByText("PC")).toBeTruthy();
  });

  it("rows découverte (« Vous regardiez » + « Découvrir ») visibles sans filtre actif", () => {
    useRecentlyViewedStore.setState({
      items: [
        {
          id: 9,
          name: "Celeste",
          slug: "celeste",
          assets: [],
          viewedAt: new Date().toISOString(),
        },
      ],
      hydrated: true,
    });
    mockQuery = { ...mockQuery, data: GAME_PAGES };
    renderScreen();
    expect(screen.getByText("Vous regardiez")).toBeTruthy();
    expect(screen.getByText("Découvrir")).toBeTruthy();
  });

  it("rows découverte masquées quand un filtre est actif", () => {
    useRecentlyViewedStore.setState({
      items: [
        {
          id: 9,
          name: "Celeste",
          slug: "celeste",
          assets: [],
          viewedAt: new Date().toISOString(),
        },
      ],
      hydrated: true,
    });
    mockParams = { genre: "1" };
    mockQuery = { ...mockQuery, data: GAME_PAGES };
    renderScreen();
    expect(screen.queryByText("Vous regardiez")).toBeNull();
    expect(screen.queryByText("Découvrir")).toBeNull();
  });

  it("historique vide → pas de « Vous regardiez », mais « Découvrir » reste", () => {
    mockQuery = { ...mockQuery, data: GAME_PAGES };
    renderScreen();
    expect(screen.queryByText("Vous regardiez")).toBeNull();
    expect(screen.getByText("Découvrir")).toBeTruthy();
  });

  it("onEndReached avec hasNextPage=true → fetchNextPage appelé", async () => {
    mockQuery = {
      ...mockQuery,
      data: GAME_PAGES,
      hasNextPage: true,
    };
    renderScreen();
    // Simule la fin de la liste (FlatList mock de RNTL expose onEndReached)
    const flatList = screen.UNSAFE_getByType(require("react-native").FlatList);
    flatList.props.onEndReached?.();
    await waitFor(() => {
      expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
    });
  });

  it("onEndReached avec hasNextPage=false → fetchNextPage NON appelé", () => {
    mockQuery = {
      ...mockQuery,
      data: GAME_PAGES,
      hasNextPage: false,
    };
    renderScreen();
    const flatList = screen.UNSAFE_getByType(require("react-native").FlatList);
    flatList.props.onEndReached?.();
    expect(mockFetchNextPage).not.toHaveBeenCalled();
  });

  it("bouton 'Effacer les filtres' → clearAll (useBrowseFilters) → état vide", async () => {
    // Contexte : filtre genre actif, résultats vides → bouton visible
    mockParams = { genre: "1" };
    mockQuery = { ...mockQuery, data: { pages: [{ results: [] }] } };
    renderScreen();
    const btn = screen.getByText("Effacer les filtres");
    expect(btn).toBeTruthy();
    fireEvent.press(btn);
    // Après clearAll, hasActiveFilters devient false → l'empty state bascule
    // sur le message "catalogue vide" (pas de filtre actif).
    await waitFor(() => {
      expect(screen.getByText(/catalogue est vide/i)).toBeTruthy();
    });
  });
});
