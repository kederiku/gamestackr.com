/**
 * Tests de l'écran fiche jeu (app/(app)/games/[slug].tsx) au niveau écran.
 *
 * On stub agressivement les enfants lourds (GameHero, GameTabs, ScreenHeader,
 * Carousel, Skeleton) pour cibler uniquement la logique d'état de l'écran :
 * loading, erreur 404, erreur réseau, goBack et rendu nominal.
 *
 * Gaps couverts (index 53 de l'audit mobile-coverage) :
 * (1) isLoading → skeleton
 * (2) erreur 404 → 'Jeu introuvable' SANS bouton Réessayer
 * (3) erreur réseau → 'Impossible de charger le jeu' AVEC bouton Réessayer
 * (4) goBack : router.canGoBack()=true → router.back(),
 *              sinon → router.replace('/(app)/(tabs)')
 * (5) otherFranchiseGames exclut le jeu courant + section visible seulement si
 *     liste non vide ET primaryFranchiseName présent
 * (6) succès → GameHero + tablist rendus
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ApiError } from "@/api/client";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

// ─── expo-router ─────────────────────────────────────────────────────────────
// On surcharge le mock global pour contrôler useLocalSearchParams.
// mockSlug est préfixé "mock" (règle babel-jest : variables autorisées dans
// les factories jest.mock si elles commencent par "mock" (insensible à la casse)).
let mockSlug = "zelda-totk";
jest.mock("expo-router", () => {
  const { Text } = require("react-native");
  return {
    useLocalSearchParams: () => ({ slug: mockSlug }),
    useRouter: () => (globalThis as Record<string, unknown>).__mockRouter,
    Redirect: ({ href }: { href: string }) => (
      <Text testID={`redirect-${href}`}>{`Redirect:${href}`}</Text>
    ),
    Link: ({ children }: { children?: React.ReactNode }) => children ?? null,
    useSegments: jest.fn(() => []),
    useFocusEffect: jest.fn(),
    usePathname: jest.fn(() => "/"),
  };
});

// ─── api/queries ─────────────────────────────────────────────────────────────
const mockUseGame = jest.fn();
const mockUseGamesByFranchise = jest.fn();
jest.mock("@/api/queries", () => ({
  api: {
    useGame: () => mockUseGame(),
    useGamesByFranchise: () => mockUseGamesByFranchise(),
  },
}));

// ─── Enfants lourds — stubs minimalistes ─────────────────────────────────────
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ bg: "#0a0a0a", accentFrom: "#7c3aed", accentTo: "#7c3aed" }),
  useEffectiveColorScheme: () => "dark",
}));

jest.mock("@/components/game-detail/GameHero", () => {
  const { Text } = require("react-native");
  return {
    GameHero: ({ game }: { game: { name: string } }) => <Text testID="game-hero">{game.name}</Text>,
  };
});

jest.mock("@/components/game-detail/GameTabs", () => {
  const { Text } = require("react-native");
  return {
    GameTablist: () => <Text testID="game-tablist">Tablist</Text>,
    GameTabsPanels: () => null,
    useGameTabsState: (game: unknown) => ({ game }),
  };
});

jest.mock("@/components/ScreenHeader", () => ({
  ScreenHeader: () => null,
}));

jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return {
    Skeleton: () => <View testID="skeleton" />,
  };
});

jest.mock("@/components/Carousel", () => ({
  Carousel: () => null,
}));

jest.mock("@/components/game-detail/TabAbout", () => ({ TabAbout: () => null }));
jest.mock("@/components/game-detail/TabPlaylists", () => ({ TabPlaylists: () => null }));
jest.mock("@/components/game-detail/TabVersions", () => ({ TabVersions: () => null }));
jest.mock("@/components/game-detail/TabGames", () => ({ TabGames: () => null }));

// useRecentlyViewed : spy sur add pour vérifier le tracking « Vous regardiez »
// au mount (sans toucher AsyncStorage).
const mockAddRecentlyViewed = jest.fn();
jest.mock("@/lib/useRecentlyViewed", () => ({
  useRecentlyViewed: () => ({
    items: [],
    add: mockAddRecentlyViewed,
    remove: jest.fn(),
    clear: jest.fn(),
    hydrated: true,
  }),
}));

// useAnimatedReaction n'est pas dans le mock global (jest.setup.ts) car il n'est
// utilisé que par cet écran. On surcharge le mock reanimated pour ajouter les
// fonctions manquantes tout en préservant les stubs du setup global.
// useAnimatedReaction : no-op (le basculement stickyActive est JS, pas animé).
// useAnimatedScrollHandler : retourne un handler vide.
jest.mock("react-native-reanimated", () => {
  // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
  const { View, FlatList } = require("react-native") as any;
  return {
    __esModule: true,
    default: {
      View,
      ScrollView: View,
      FlatList,
      Text: View,
      Image: View,
      // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
      createAnimatedComponent: (c: any) => c,
    },
    View,
    ScrollView: View,
    FlatList,
    Text: View,
    Image: View,
    // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
    useSharedValue: (v: any) => ({ value: v }),
    useAnimatedStyle: () => ({}),
    useAnimatedScrollHandler: () => () => undefined,
    useAnimatedReaction: jest.fn(),
    // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
    withTiming: (v: any) => v,
    // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
    withSpring: (v: any) => v,
    // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
    withRepeat: jest.fn((v: any) => v),
    cancelAnimation: jest.fn(),
    runOnJS:
      // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
        (fn: (...a: any[]) => unknown) =>
        // biome-ignore lint/suspicious/noExplicitAny: jest factory dynamique
        (...args: any[]) =>
          fn(...args),
    FadeIn: { duration: () => ({}) },
    FadeOut: { duration: () => ({}) },
    FadeInDown: { duration: () => ({}) },
    FadeOutDown: { duration: () => ({}) },
    FadeOutUp: { duration: () => ({}) },
    Easing: {
      linear: () => undefined,
      inOut: () => () => undefined,
      bezier: () => () => undefined,
    },
    Extrapolation: { CLAMP: "clamp" },
    interpolate: () => 0,
  };
});

// ─── Import sous les mocks ────────────────────────────────────────────────────
import GameDetailScreen from "../app/(app)/games/[slug]";

function renderScreen() {
  function Wrapper({ children }: { children: ReactNode }) {
    return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
  }
  return render(<GameDetailScreen />, { wrapper: Wrapper });
}

// biome-ignore lint/suspicious/noExplicitAny: fixture helper
const buildGame = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  slug: "zelda-totk",
  name: "The Legend of Zelda: Tears of the Kingdom",
  description: "An epic adventure.",
  category: "MAIN_GAME",
  genres: [],
  franchises: [],
  tags: [],
  companies: [],
  releases: [],
  age_ratings: [],
  assets: [],
  children: [],
  included_games: [],
  ...overrides,
});

// biome-ignore lint/suspicious/noExplicitAny: fixture helper
const buildGameLite = (overrides: Record<string, unknown> = {}): any => ({
  id: 99,
  slug: "zelda-botw",
  name: "Breath of the Wild",
  assets: [],
  ...overrides,
});

const baseUseGameState = {
  data: undefined,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
  isRefetching: false,
};

describe("GameDetailScreen", () => {
  beforeEach(() => {
    mockSlug = "zelda-totk";
    mockUseGame.mockReset();
    mockUseGamesByFranchise.mockReset();
    mockAddRecentlyViewed.mockReset();
    mockUseGame.mockReturnValue({ ...baseUseGameState });
    mockUseGamesByFranchise.mockReturnValue({ data: undefined });
  });

  // ─── (1) Skeleton pendant le chargement ─────────────────────────────────────
  it("affiche un skeleton pendant le chargement initial", () => {
    mockUseGame.mockReturnValue({ ...baseUseGameState, isLoading: true });
    renderScreen();
    // Plusieurs Skeleton sont rendus (image hero + lignes de texte)
    expect(screen.getAllByTestId("skeleton").length).toBeGreaterThanOrEqual(1);
    // GameHero pas encore rendu
    expect(screen.queryByTestId("game-hero")).toBeNull();
  });

  // ─── (2) Erreur 404 ─────────────────────────────────────────────────────────
  it("affiche 'Jeu introuvable' sans bouton Réessayer pour un 404", () => {
    const notFoundError = new ApiError("Not found", 404, null);
    mockUseGame.mockReturnValue({
      ...baseUseGameState,
      isError: true,
      error: notFoundError,
    });
    renderScreen();
    expect(screen.getByText("Jeu introuvable")).toBeTruthy();
    // Pas de bouton Réessayer pour un 404
    expect(screen.queryByText("Réessayer")).toBeNull();
    // Bouton retour toujours présent
    expect(screen.getByText("Retour à l'accueil")).toBeTruthy();
  });

  // ─── (3) Erreur réseau / 500 ─────────────────────────────────────────────────
  it("affiche 'Impossible de charger le jeu' avec bouton Réessayer pour une erreur 500", () => {
    const networkError = new ApiError("Server error", 500, null);
    mockUseGame.mockReturnValue({
      ...baseUseGameState,
      isError: true,
      error: networkError,
    });
    renderScreen();
    expect(screen.getByText("Impossible de charger le jeu")).toBeTruthy();
    // Bouton Réessayer présent pour les erreurs non-404
    expect(screen.getByText("Réessayer")).toBeTruthy();
  });

  it("le bouton Réessayer appelle refetch", () => {
    const refetchMock = jest.fn();
    mockUseGame.mockReturnValue({
      ...baseUseGameState,
      isError: true,
      error: new ApiError("Server error", 500, null),
      refetch: refetchMock,
    });
    renderScreen();
    fireEvent.press(screen.getByText("Réessayer"));
    expect(refetchMock).toHaveBeenCalledTimes(1);
  });

  // ─── (4) goBack — canGoBack=true → router.back() ────────────────────────────
  it("appelle router.back() quand canGoBack=true", () => {
    mockRouter.canGoBack.mockReturnValue(true);
    mockUseGame.mockReturnValue({
      ...baseUseGameState,
      isError: true,
      error: new ApiError("Not found", 404, null),
    });
    renderScreen();
    fireEvent.press(screen.getByText("Retour à l'accueil"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  // ─── (4) goBack — canGoBack=false → router.replace() ────────────────────────
  it("appelle router.replace('/(app)/(tabs)') quand canGoBack=false (deep link direct)", () => {
    mockRouter.canGoBack.mockReturnValue(false);
    mockUseGame.mockReturnValue({
      ...baseUseGameState,
      isError: true,
      error: new ApiError("Not found", 404, null),
    });
    renderScreen();
    fireEvent.press(screen.getByText("Retour à l'accueil"));
    expect(mockRouter.replace).toHaveBeenCalledWith("/(app)/(tabs)");
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  // ─── (5) Section franchise — exclut le jeu courant ──────────────────────────
  it("affiche 'Plus de <franchise>' en excluant le jeu courant (filtre g.id !== game.id)", () => {
    // Le jeu courant a id=1. La liste de franchise inclut id=1 ET id=99.
    // Seul id=99 doit figurer dans "autres jeux de la franchise".
    const game = buildGame({
      id: 1,
      franchises: [{ id: 10, name: "Zelda", slug: "zelda" }],
    });
    mockUseGame.mockReturnValue({ ...baseUseGameState, data: game });
    mockUseGamesByFranchise.mockReturnValue({
      data: {
        results: [
          { id: 1, slug: "zelda-totk", name: "Tears of the Kingdom", assets: [] },
          buildGameLite({ id: 99 }),
        ],
      },
    });
    renderScreen();
    // Section visible car la liste filtrée (id≠1) est non vide
    expect(screen.getByText("Plus de Zelda")).toBeTruthy();
  });

  it("n'affiche PAS la section franchise si otherFranchiseGames est vide après filtre", () => {
    // La liste de franchise ne contient que le jeu courant (id=1)
    const game = buildGame({
      id: 1,
      franchises: [{ id: 10, name: "Zelda", slug: "zelda" }],
    });
    mockUseGame.mockReturnValue({ ...baseUseGameState, data: game });
    mockUseGamesByFranchise.mockReturnValue({
      data: {
        results: [{ id: 1, slug: "zelda-totk", name: "Tears of the Kingdom", assets: [] }],
      },
    });
    renderScreen();
    expect(screen.queryByText("Plus de Zelda")).toBeNull();
  });

  it("n'affiche PAS la section franchise quand le jeu n'a pas de franchise", () => {
    const game = buildGame({ id: 1, franchises: [] });
    mockUseGame.mockReturnValue({ ...baseUseGameState, data: game });
    mockUseGamesByFranchise.mockReturnValue({
      data: { results: [buildGameLite({ id: 99 })] },
    });
    renderScreen();
    expect(screen.queryByText(/Plus de/)).toBeNull();
  });

  // ─── (6) Succès — GameHero + tablist rendus ──────────────────────────────────
  it("rend GameHero et le tablist en cas de succès", () => {
    const game = buildGame({ name: "The Legend of Zelda: Tears of the Kingdom" });
    mockUseGame.mockReturnValue({ ...baseUseGameState, data: game });
    renderScreen();
    expect(screen.getByTestId("game-hero")).toBeTruthy();
    // Le tablist est rendu 2 fois (in-flow + overlay sticky)
    expect(screen.getAllByTestId("game-tablist").length).toBeGreaterThanOrEqual(1);
  });

  // ─── (7) Tracking « Vous regardiez » (parité useEffect web) ──────────────────
  it("ajoute le jeu à l'historique recently-viewed au mount (équivalent useEffect web)", () => {
    const game = buildGame();
    mockUseGame.mockReturnValue({ ...baseUseGameState, data: game });
    renderScreen();
    expect(mockAddRecentlyViewed).toHaveBeenCalledTimes(1);
    expect(mockAddRecentlyViewed).toHaveBeenCalledWith(game);
  });

  it("ne tracke PAS pendant le chargement ni en erreur", () => {
    mockUseGame.mockReturnValue({ ...baseUseGameState, isLoading: true });
    renderScreen();
    expect(mockAddRecentlyViewed).not.toHaveBeenCalled();

    mockUseGame.mockReturnValue({
      ...baseUseGameState,
      isError: true,
      error: new ApiError("Not found", 404, null),
    });
    renderScreen();
    expect(mockAddRecentlyViewed).not.toHaveBeenCalled();
  });
});
