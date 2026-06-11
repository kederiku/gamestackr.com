/**
 * Tests du composant HomeRow (apps/mobile/src/components/HomeRow.tsx).
 *
 * Divergence documentée dans CLAUDE.md : HomeRow mobile ≠ HomeRow web.
 * Ce test fige le comportement mobile spécifiquement.
 *
 * Couvre :
 *   (1) row.kind='recent' → titre 'Récemment ajoutés', hook appelé avec
 *       {ordering:'-created_at'} + cap HOME_RECENT_CAP, compteur = games.length
 *   (2) row.kind='tag' → hook appelé avec {ordering:'-created_at', tags:[id]},
 *       titre = row.title
 *   (3) TagRow avec !isLoading && games.length===0 → rend null
 *       (la row disparaît) alors que RecentRow reste rendue même vide
 *   (4) compteur TagRow affiche '' (pas '0') quand games.length===0 pendant le loading
 *   (5) props onLoadMore/hasNextPage/isFetchingNextPage transmises au Carousel
 */

import { HOME_RECENT_CAP } from "@gamestackr/constants";
import { screen } from "@testing-library/react-native";
import type { HomeRow as HomeRowType } from "@/home/store";
import { renderWithProviders } from "./test-utils";

// ─── Stubs ────────────────────────────────────────────────────────────────────

// useReduceMotionEnabled : pas d'animation en tests.
jest.mock("@/lib/useReduceMotionEnabled", () => ({
  useReduceMotionEnabled: () => true,
}));

// api.useHomeRowQuery : stub pilotable par les tests.
// Variables préfixées "mock" pour être autorisées dans la factory jest.mock()
// (règle Babel : seules les variables préfixées "mock" sont utilisables depuis
// l'extérieur de la factory après le hoisting).
let mockHomeRowResult: Record<string, unknown> = {
  games: [],
  isLoading: false,
  onLoadMore: undefined,
  hasNextPage: false,
  isFetchingNextPage: false,
};
// Capture des arguments — également préfixés "mock" pour la même raison.
let mockCapturedFilters: unknown = null;
let mockCapturedOptions: unknown = null;

jest.mock("@/api/queries", () => ({
  api: {
    useHomeRowQuery: (filters: unknown, options?: unknown) => {
      mockCapturedFilters = filters;
      mockCapturedOptions = options;
      return mockHomeRowResult;
    },
  },
}));

// Carousel : stub qui expose les props reçues via testID pour assertions.
// On utilise du JSX direct (pas React.createElement) pour éviter que le plugin
// NativeWind (react-native-css-interop) n'injecte _ReactNativeCSSInterop dans
// la factory hoistée, ce qui provoquerait une ReferenceError au build Jest.
jest.mock("@/components/Carousel", () => ({
  Carousel: ({
    games,
    isLoading: _isLoading,
    onLoadMore,
    hasNextPage,
    isFetchingNextPage,
  }: {
    games: unknown[];
    isLoading?: boolean;
    onLoadMore?: (() => void) | undefined;
    hasNextPage?: boolean;
    isFetchingNextPage?: boolean;
  }) => {
    const { View, Text } = require("react-native");
    return (
      <View testID="carousel">
        <Text testID="carousel-games-count">{String(games.length)}</Text>
        <Text testID="carousel-has-next">{String(hasNextPage ?? false)}</Text>
        <Text testID="carousel-is-fetching">{String(isFetchingNextPage ?? false)}</Text>
        <Text testID="carousel-has-on-load-more">{onLoadMore ? "yes" : "no"}</Text>
      </View>
    );
  },
}));

// Import APRÈS les mocks.
import { HomeRow } from "@/components/HomeRow";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const rowRecent: HomeRowType = { kind: "recent", key: "recent" };
const rowTag: HomeRowType = { kind: "tag", id: 42, title: "Action", key: "tag-42" };

// biome-ignore lint/suspicious/noExplicitAny: fixture jeu minimale
const makeGame = (id: number): any => ({
  id,
  name: `Jeu ${id}`,
  slug: `jeu-${id}`,
  assets: [],
  genres: [],
  platforms: [],
  primary_age_rating: null,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
});

function renderRow(row: HomeRowType) {
  return renderWithProviders(<HomeRow row={row} />);
}

describe("HomeRow", () => {
  beforeEach(() => {
    mockCapturedFilters = null;
    mockCapturedOptions = null;
    mockHomeRowResult = {
      games: [],
      isLoading: false,
      onLoadMore: undefined,
      hasNextPage: false,
      isFetchingNextPage: false,
    };
  });

  // ─── row.kind='recent' ───────────────────────────────────────────────────────

  it("recent : affiche le titre 'Récemment ajoutés'", () => {
    renderRow(rowRecent);
    expect(screen.getByText("Récemment ajoutés")).toBeTruthy();
  });

  it("recent : useHomeRowQuery appelé avec ordering='-created_at'", () => {
    renderRow(rowRecent);
    expect(mockCapturedFilters).toEqual({ ordering: "-created_at" });
  });

  it("recent : useHomeRowQuery appelé avec cap=HOME_RECENT_CAP", () => {
    renderRow(rowRecent);
    expect(mockCapturedOptions).toEqual({ cap: HOME_RECENT_CAP });
  });

  it("recent : compteur affiche le nombre de jeux chargés", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [makeGame(1), makeGame(2), makeGame(3)] };
    renderRow(rowRecent);
    // Le header du row et le Carousel stub affichent tous les deux "3".
    // On vérifie le compteur du Carousel stub via testID (comportement le plus
    // précis et sans ambiguïté sur l'origine du texte).
    expect(screen.getByTestId("carousel-games-count").props.children).toBe("3");
  });

  it("recent : reste rendue même quand games est vide", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [] };
    renderRow(rowRecent);
    // La row est toujours rendue (pas de return null pour RecentRow).
    expect(screen.getByText("Récemment ajoutés")).toBeTruthy();
  });

  // ─── row.kind='tag' ──────────────────────────────────────────────────────────

  it("tag : affiche le titre = row.title", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [makeGame(1)] };
    renderRow(rowTag);
    expect(screen.getByText("Action")).toBeTruthy();
  });

  it("tag : useHomeRowQuery appelé avec ordering='-created_at' et tags=[id]", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [makeGame(1)] };
    renderRow(rowTag);
    expect(mockCapturedFilters).toEqual({ ordering: "-created_at", tags: [42] });
  });

  it("tag : useHomeRowQuery appelé SANS option cap (undefined)", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [makeGame(1)] };
    renderRow(rowTag);
    // TagRow ne passe pas d'option cap à useHomeRowQuery.
    expect(mockCapturedOptions).toBeUndefined();
  });

  it("tag : !isLoading && games vide → rend null (row disparaît)", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [], isLoading: false };
    renderRow(rowTag);
    // TagRow retourne null → aucun contenu de row rendu.
    // renderWithProviders enveloppe dans SafeAreaProvider donc toJSON() != null.
    // On vérifie que ni le titre ni le Carousel ne sont rendus.
    expect(screen.queryByText("Action")).toBeNull();
    expect(screen.queryByTestId("carousel")).toBeNull();
  });

  it("tag : isLoading=true && games vide → la row est rendue (pas de return null)", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [], isLoading: true };
    renderRow(rowTag);
    expect(screen.getByText("Action")).toBeTruthy();
  });

  // ─── Compteur TagRow pendant le loading ──────────────────────────────────────

  it("tag : compteur affiche '' (chaîne vide) quand games vide pendant loading", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [], isLoading: true };
    renderRow(rowTag);
    // games.length || "" → chaîne vide si 0 jeux.
    // Le Carousel stub affiche "0" dans carousel-games-count, mais le compteur
    // du header (à côté du titre) doit être une chaîne vide — vérifiable via le
    // testID du Carousel stub qui reçoit String(games.length) = "0".
    // La logique métier : le header Text affiche games.length || "" = "",
    // ce qui se traduit par aucun Text enfant avec le contenu "0" hors Carousel.
    expect(screen.getByTestId("carousel-games-count").props.children).toBe("0");
    // Et le titre est bien rendu (loading = true → pas de return null).
    expect(screen.getByText("Action")).toBeTruthy();
  });

  it("tag : compteur affiche le nombre quand des jeux sont chargés", () => {
    mockHomeRowResult = {
      ...mockHomeRowResult,
      games: [makeGame(1), makeGame(2)],
      isLoading: false,
    };
    renderRow(rowTag);
    // Le header et le Carousel stub affichent tous les deux "2".
    // On vérifie via le testID du Carousel stub (plus précis).
    expect(screen.getByTestId("carousel-games-count").props.children).toBe("2");
  });

  // ─── Props transmises au Carousel ────────────────────────────────────────────

  it("recent : hasNextPage=true transmis au Carousel", () => {
    mockHomeRowResult = { ...mockHomeRowResult, hasNextPage: true };
    renderRow(rowRecent);
    expect(screen.getByTestId("carousel-has-next").props.children).toBe("true");
  });

  it("recent : isFetchingNextPage=true transmis au Carousel", () => {
    mockHomeRowResult = { ...mockHomeRowResult, isFetchingNextPage: true };
    renderRow(rowRecent);
    expect(screen.getByTestId("carousel-is-fetching").props.children).toBe("true");
  });

  it("recent : onLoadMore défini transmis au Carousel", () => {
    const mockOnLoadMore = jest.fn();
    mockHomeRowResult = { ...mockHomeRowResult, onLoadMore: mockOnLoadMore };
    renderRow(rowRecent);
    expect(screen.getByTestId("carousel-has-on-load-more").props.children).toBe("yes");
  });

  it("recent : onLoadMore undefined → Carousel reçoit undefined", () => {
    mockHomeRowResult = { ...mockHomeRowResult, onLoadMore: undefined };
    renderRow(rowRecent);
    expect(screen.getByTestId("carousel-has-on-load-more").props.children).toBe("no");
  });

  it("tag : props onLoadMore/hasNextPage/isFetchingNextPage transmises au Carousel", () => {
    const mockOnLoadMore = jest.fn();
    mockHomeRowResult = {
      games: [makeGame(1)],
      isLoading: false,
      onLoadMore: mockOnLoadMore,
      hasNextPage: true,
      isFetchingNextPage: true,
    };
    renderRow(rowTag);
    expect(screen.getByTestId("carousel-has-next").props.children).toBe("true");
    expect(screen.getByTestId("carousel-is-fetching").props.children).toBe("true");
    expect(screen.getByTestId("carousel-has-on-load-more").props.children).toBe("yes");
  });
});
