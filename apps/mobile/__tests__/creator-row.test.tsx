/**
 * Tests du rang creator de la home (src/components/home/CreatorRow.tsx) —
 * miroir de apps/web/src/components/home/CreatorRow.tsx :
 *   (1) fetch via useCreatorRowPlaylists(slug)
 *   (2) collapse si effectiveCount (playlistsCount ?? sample) < 10
 *   (3) header : eyebrow « Creator », titre cliquable → /creators/<slug>,
 *       compteur = playlistsCount (total réel) plutôt que sample.length
 *   (4) card creator en tête du carrousel (tap → fiche creator)
 *   (5) playlists sans first_video_youtube_id / game.slug écartées
 */

import { fireEvent, screen } from "@testing-library/react-native";
import { mockRouter, renderWithProviders } from "./test-utils";

// ─── Stubs ────────────────────────────────────────────────────────────────────

jest.mock("@/lib/useReduceMotionEnabled", () => ({
  useReduceMotionEnabled: () => true,
}));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed", textMuted: "#888" }),
}));

jest.mock("@/components/CreatorAvatar", () => ({
  CreatorAvatar: () => null,
}));

jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return {
    Skeleton: () => <View testID="skeleton" />,
    SkeletonCard: () => <View testID="skeleton-card" />,
  };
});

jest.mock("@/components/home/LetsPlayCard", () => {
  const { View } = require("react-native");
  return {
    LetsPlayCard: ({ playlistId }: { playlistId: number }) => (
      <View testID={`lets-play-card-${playlistId}`} />
    ),
  };
});

let mockRowPlaylistsResult: Record<string, unknown> = { data: undefined, isLoading: false };
let mockCapturedSlug: string | null = null;

jest.mock("@/api/queries", () => ({
  api: {
    useCreatorRowPlaylists: (slug: string) => {
      mockCapturedSlug = slug;
      return mockRowPlaylistsResult;
    },
  },
}));

// Import APRÈS les mocks.
import { CreatorRow } from "@/components/home/CreatorRow";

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
    first_release_year: 2021,
    category: null,
  },
  ...overrides,
});

const makePlaylists = (count: number) =>
  Array.from({ length: count }, (_, i) => makePlaylist(i + 1));

describe("CreatorRow", () => {
  beforeEach(() => {
    mockCapturedSlug = null;
    mockRowPlaylistsResult = { data: makePlaylists(12), isLoading: false };
  });

  it("fetch les playlists du creator via son slug", () => {
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={30} />);
    expect(mockCapturedSlug).toBe("alice");
  });

  it("rend l'eyebrow Creator, le titre et une card par playlist", () => {
    // 10 playlists (= fenêtre initiale de la FlatList en test — la
    // virtualisation ne monte pas au-delà sans scroll).
    mockRowPlaylistsResult = { data: makePlaylists(10), isLoading: false };
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={30} />);
    expect(screen.getByText("Creator")).toBeTruthy();
    expect(screen.getAllByText("Alice").length).toBeGreaterThan(0);
    expect(screen.getAllByTestId(/^lets-play-card-\d+$/)).toHaveLength(10);
  });

  it("affiche le compteur réel (playlistsCount) plutôt que la taille du sample", () => {
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={30} />);
    expect(screen.getByText("30")).toBeTruthy();
    expect(screen.getByText("30 let's plays")).toBeTruthy();
  });

  it("titre cliquable → push vers /creators/<slug>", () => {
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={30} />);
    fireEvent.press(screen.getByLabelText("Voir tout : Alice"));
    expect(mockRouter.push).toHaveBeenCalledWith("/creators/alice");
  });

  it("card creator en tête du carrousel → push vers /creators/<slug>", () => {
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={30} />);
    fireEvent.press(screen.getByLabelText("Voir la fiche du creator Alice"));
    expect(mockRouter.push).toHaveBeenCalledWith("/creators/alice");
  });

  it("collapse si playlistsCount < 10 (compteur réel prioritaire)", () => {
    mockRowPlaylistsResult = { data: makePlaylists(12), isLoading: false };
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={4} />);
    expect(screen.queryByText("Creator")).toBeNull();
  });

  it("collapse sur la taille du sample si playlistsCount absent", () => {
    mockRowPlaylistsResult = { data: makePlaylists(5), isLoading: false };
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={null} />);
    expect(screen.queryByText("Creator")).toBeNull();
  });

  it("pendant le loading → skeletons rendus (pas de collapse anti-flash)", () => {
    mockRowPlaylistsResult = { data: undefined, isLoading: true };
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={null} />);
    expect(screen.getByText("Creator")).toBeTruthy();
    expect(screen.getAllByTestId("skeleton-card").length).toBeGreaterThan(0);
  });

  it("écarte les playlists sans first_video_youtube_id ou sans game.slug", () => {
    mockRowPlaylistsResult = {
      data: [
        ...makePlaylists(10),
        makePlaylist(11, { first_video_youtube_id: null }),
        makePlaylist(12, { game: { id: 120, slug: "", name: "Sans slug", assets: [] } }),
      ],
      isLoading: false,
    };
    renderWithProviders(<CreatorRow slug="alice" title="Alice" playlistsCount={30} />);
    expect(screen.getAllByTestId(/^lets-play-card-\d+$/)).toHaveLength(10);
  });
});
