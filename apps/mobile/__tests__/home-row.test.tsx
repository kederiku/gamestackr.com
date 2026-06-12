/**
 * Tests du composant HomeRow (apps/mobile/src/components/HomeRow.tsx) —
 * parité web (apps/web/src/components/HomeRow.tsx) :
 *   (1) dispatch tag/genre/franchise → useHomeRowQuery avec les bons filtres
 *   (2) titres cliquables vers les hubs `/tags|genres|franchises/<slug>`
 *   (3) collapse si < 10 jeux ET !hasNextPage (et pas pendant le loading)
 *   (4) dispatch creator → CreatorRow (stub)
 */

import { fireEvent, screen } from "@testing-library/react-native";
import type { HomeRow as HomeRowType } from "@/home/store";
import { mockRouter, renderWithProviders } from "./test-utils";

// ─── Stubs ────────────────────────────────────────────────────────────────────

// useReduceMotionEnabled : pas d'animation en tests.
jest.mock("@/lib/useReduceMotionEnabled", () => ({
  useReduceMotionEnabled: () => true,
}));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed", textMuted: "#888", textDim: "#666" }),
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

// CreatorRow : stub — sa logique (fetch playlists, collapse) est testée dans
// creator-row.test.tsx. Ici on vérifie uniquement le dispatch + les props.
jest.mock("@/components/home/CreatorRow", () => ({
  CreatorRow: ({
    slug,
    title,
    playlistsCount,
  }: {
    slug: string;
    title: string;
    playlistsCount?: number | null;
  }) => {
    const { View, Text } = require("react-native");
    return (
      <View testID="creator-row">
        <Text testID="creator-row-slug">{slug}</Text>
        <Text testID="creator-row-title">{title}</Text>
        <Text testID="creator-row-count">{String(playlistsCount)}</Text>
      </View>
    );
  },
}));

// Import APRÈS les mocks.
import { HomeRow } from "@/components/HomeRow";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const rowTag: HomeRowType = { kind: "tag", id: 42, slug: "action", title: "Action", key: "tag:42" };
const rowGenre: HomeRowType = { kind: "genre", id: 7, slug: "rpg", title: "RPG", key: "genre:7" };
const rowFranchise: HomeRowType = {
  kind: "franchise",
  id: 3,
  slug: "zelda",
  title: "Zelda",
  key: "franchise:3",
};
const rowCreator: HomeRowType = {
  kind: "creator",
  slug: "alice",
  title: "Alice",
  key: "creator:alice",
  playlistsCount: 42,
};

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

const makeGames = (count: number) => Array.from({ length: count }, (_, i) => makeGame(i + 1));

function renderRow(row: HomeRowType) {
  return renderWithProviders(<HomeRow row={row} />);
}

describe("HomeRow", () => {
  beforeEach(() => {
    mockCapturedFilters = null;
    mockCapturedOptions = null;
    mockHomeRowResult = {
      games: makeGames(10),
      isLoading: false,
      onLoadMore: undefined,
      hasNextPage: false,
      isFetchingNextPage: false,
    };
  });

  // ─── Dispatch des filtres par kind ───────────────────────────────────────────

  it("tag : useHomeRowQuery appelé avec ordering='-created_at' et tags=[id]", () => {
    renderRow(rowTag);
    expect(mockCapturedFilters).toEqual({ ordering: "-created_at", tags: [42] });
    expect(mockCapturedOptions).toBeUndefined();
    expect(screen.getByText("Action")).toBeTruthy();
  });

  it("genre : useHomeRowQuery appelé avec genres=[id]", () => {
    renderRow(rowGenre);
    expect(mockCapturedFilters).toEqual({ ordering: "-created_at", genres: [7] });
    expect(screen.getByText("RPG")).toBeTruthy();
  });

  it("franchise : useHomeRowQuery appelé avec franchise=id", () => {
    renderRow(rowFranchise);
    expect(mockCapturedFilters).toEqual({ ordering: "-created_at", franchise: 3 });
    expect(screen.getByText("Zelda")).toBeTruthy();
  });

  // ─── Titres cliquables vers les hubs ─────────────────────────────────────────

  it("tag : tap sur le titre → push vers /tags/<slug>", () => {
    renderRow(rowTag);
    fireEvent.press(screen.getByLabelText("Voir tout : Action"));
    expect(mockRouter.push).toHaveBeenCalledWith("/tags/action");
  });

  it("genre : tap sur le titre → push vers /genres/<slug>", () => {
    renderRow(rowGenre);
    fireEvent.press(screen.getByLabelText("Voir tout : RPG"));
    expect(mockRouter.push).toHaveBeenCalledWith("/genres/rpg");
  });

  it("franchise : tap sur le titre → push vers /franchises/<slug>", () => {
    renderRow(rowFranchise);
    fireEvent.press(screen.getByLabelText("Voir tout : Zelda"));
    expect(mockRouter.push).toHaveBeenCalledWith("/franchises/zelda");
  });

  // ─── Collapse < MIN_GAMES_PER_ROW ────────────────────────────────────────────

  it("collapse : < 10 jeux ET !hasNextPage → rend null", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: makeGames(3), hasNextPage: false };
    renderRow(rowTag);
    expect(screen.queryByText("Action")).toBeNull();
    expect(screen.queryByTestId("carousel")).toBeNull();
  });

  it("pas de collapse : < 10 jeux mais hasNextPage=true (≥ 20 jeux dispo serveur)", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: makeGames(3), hasNextPage: true };
    renderRow(rowTag);
    expect(screen.getByText("Action")).toBeTruthy();
  });

  it("pas de collapse pendant le loading (anti-flash)", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: [], isLoading: true };
    renderRow(rowTag);
    expect(screen.getByText("Action")).toBeTruthy();
  });

  it("rendue avec exactement 10 jeux", () => {
    mockHomeRowResult = { ...mockHomeRowResult, games: makeGames(10) };
    renderRow(rowTag);
    expect(screen.getByText("Action")).toBeTruthy();
    expect(screen.getByTestId("carousel-games-count").props.children).toBe("10");
  });

  // ─── Dispatch creator ────────────────────────────────────────────────────────

  it("creator : délègue à CreatorRow avec slug/title/playlistsCount", () => {
    renderRow(rowCreator);
    expect(screen.getByTestId("creator-row")).toBeTruthy();
    expect(screen.getByTestId("creator-row-slug").props.children).toBe("alice");
    expect(screen.getByTestId("creator-row-title").props.children).toBe("Alice");
    expect(screen.getByTestId("creator-row-count").props.children).toBe("42");
    // Pas de fetch jeux pour un rang creator.
    expect(mockCapturedFilters).toBeNull();
  });

  // ─── Props transmises au Carousel ────────────────────────────────────────────

  it("props onLoadMore/hasNextPage/isFetchingNextPage transmises au Carousel", () => {
    const mockOnLoadMore = jest.fn();
    mockHomeRowResult = {
      games: makeGames(10),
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
