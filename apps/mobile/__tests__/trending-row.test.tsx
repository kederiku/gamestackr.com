/**
 * Tests de la row « Tendances » (src/components/home/TrendingRow.tsx) —
 * miroir de apps/web/src/components/home/TrendingRow.tsx :
 *   (1) collapse complet (null) si < 3 playlists utilisables
 *   (2) filtre AVANT seuil : playlists sans first_video_youtube_id ou sans
 *       game.slug écartées
 *   (3) ≥ 3 utilisables → header + une card par playlist
 *   (4) skeletons pendant le loading (pas de collapse anti-flash)
 *   (5) props passées à LetsPlayCard (playlistId + firstVideoYoutubeId)
 */

import { screen } from "@testing-library/react-native";
import { renderWithProviders } from "./test-utils";

// ─── Stubs ────────────────────────────────────────────────────────────────────

jest.mock("@/lib/useReduceMotionEnabled", () => ({
  useReduceMotionEnabled: () => true,
}));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed", textMuted: "#888" }),
}));

let mockTrendingResult: Record<string, unknown> = { data: undefined, isLoading: false };
let mockCapturedTimeframe: string | null = null;

jest.mock("@/api/queries", () => ({
  api: {
    useTrendingPlaylists: (timeframe: string) => {
      mockCapturedTimeframe = timeframe;
      return mockTrendingResult;
    },
  },
}));

jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return {
    Skeleton: () => <View testID="skeleton" />,
    SkeletonCard: () => <View testID="skeleton-card" />,
  };
});

jest.mock("@/components/home/LetsPlayCard", () => {
  const { Text, View } = require("react-native");
  return {
    LetsPlayCard: ({
      playlistId,
      firstVideoYoutubeId,
      name,
    }: {
      playlistId: number;
      firstVideoYoutubeId: string;
      name: string;
    }) => (
      <View testID={`lets-play-card-${playlistId}`}>
        <Text testID={`lets-play-card-${playlistId}-yt`}>{firstVideoYoutubeId}</Text>
        <Text>{name}</Text>
      </View>
    ),
  };
});

// Import APRÈS les mocks.
import { TrendingRow } from "@/components/home/TrendingRow";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

// biome-ignore lint/suspicious/noExplicitAny: fixture playlist slim minimale
const makePlaylist = (id: number, overrides: Record<string, unknown> = {}): any => ({
  id,
  first_video_youtube_id: `yt-${id}`,
  game: {
    id: id * 10,
    slug: `jeu-${id}`,
    name: `Jeu ${id}`,
    assets: [],
    first_release_year: 2020,
    category: null,
  },
  ...overrides,
});

describe("TrendingRow", () => {
  beforeEach(() => {
    mockCapturedTimeframe = null;
    mockTrendingResult = { data: undefined, isLoading: false };
  });

  it("demande les tendances de la semaine (timeframe='week')", () => {
    mockTrendingResult = { data: [], isLoading: false };
    renderWithProviders(<TrendingRow />);
    expect(mockCapturedTimeframe).toBe("week");
  });

  it("≥ 3 playlists utilisables → header + une card par playlist", () => {
    mockTrendingResult = {
      data: [makePlaylist(1), makePlaylist(2), makePlaylist(3), makePlaylist(4)],
      isLoading: false,
    };
    renderWithProviders(<TrendingRow />);
    expect(screen.getByText("Tendances")).toBeTruthy();
    expect(screen.getByText("Les Let's Play les plus regardés cette semaine")).toBeTruthy();
    expect(screen.getAllByTestId(/^lets-play-card-\d+$/)).toHaveLength(4);
  });

  it("< 3 playlists → collapse complet (rend null)", () => {
    mockTrendingResult = { data: [makePlaylist(1), makePlaylist(2)], isLoading: false };
    renderWithProviders(<TrendingRow />);
    expect(screen.queryByText("Tendances")).toBeNull();
  });

  it("filtre les playlists sans first_video_youtube_id ou sans game.slug AVANT le seuil", () => {
    mockTrendingResult = {
      data: [
        makePlaylist(1),
        makePlaylist(2),
        makePlaylist(3, { first_video_youtube_id: null }),
        makePlaylist(4, { game: { id: 40, slug: "", name: "Sans slug", assets: [] } }),
      ],
      isLoading: false,
    };
    // 4 brutes mais seulement 2 utilisables → sous le seuil → collapse.
    renderWithProviders(<TrendingRow />);
    expect(screen.queryByText("Tendances")).toBeNull();
  });

  it("exactement 3 utilisables → rendue", () => {
    mockTrendingResult = {
      data: [makePlaylist(1), makePlaylist(2), makePlaylist(3)],
      isLoading: false,
    };
    renderWithProviders(<TrendingRow />);
    expect(screen.getByText("Tendances")).toBeTruthy();
    expect(screen.getAllByTestId(/^lets-play-card-\d+$/)).toHaveLength(3);
  });

  it("pendant le loading → skeletons rendus (pas de collapse anti-flash)", () => {
    mockTrendingResult = { data: undefined, isLoading: true };
    renderWithProviders(<TrendingRow />);
    expect(screen.getByText("Tendances")).toBeTruthy();
    expect(screen.getAllByTestId("skeleton-card").length).toBeGreaterThan(0);
  });

  it("transmet playlistId + firstVideoYoutubeId à la card (navigation lecteur)", () => {
    mockTrendingResult = {
      data: [makePlaylist(1), makePlaylist(2), makePlaylist(3)],
      isLoading: false,
    };
    renderWithProviders(<TrendingRow />);
    expect(screen.getByTestId("lets-play-card-1-yt").props.children).toBe("yt-1");
  });
});
