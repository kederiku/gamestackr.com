import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import * as RN from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import VideoPlayerScreen from "@/../app/(app)/playlists/[id]/videos/[youtubeId]";

// spyOn évite le requireActual problématique de jest.mock("react-native", ...).
// Chaque test override les dimensions retournées via mockReturnValue.
const useWindowDimensionsSpy = jest.spyOn(RN, "useWindowDimensions");

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "1", youtubeId: "abc123" }),
  useRouter: () => ({ replace: jest.fn(), back: jest.fn(), canGoBack: () => false }),
}));

const mockUnlockAsync = jest.fn().mockResolvedValue(undefined);
const mockLockAsync = jest.fn().mockResolvedValue(undefined);
jest.mock("expo-screen-orientation", () => ({
  unlockAsync: () => mockUnlockAsync(),
  lockAsync: (lock: unknown) => mockLockAsync(lock),
  OrientationLock: { PORTRAIT_UP: "PORTRAIT_UP" },
}));

// react-native-youtube-iframe : mocké globalement (jest.setup.ts) en forwardRef
// inerte exposant un player stubbé → pas de redéclaration locale ici.

// FavoriteButton : branche useFavorites (React Query + auth + toast) — hors
// scope du test du player. Couvert par favoris-button.test.tsx.
jest.mock("@/components/FavoriteButton", () => ({
  FavoriteButton: () => null,
}));

const mockUsePlaylist = jest.fn();
jest.mock("@/api/queries", () => ({
  api: {
    usePlaylist: () => mockUsePlaylist(),
    // Suivi de lecture : useResumePosition lit by-playlist, le player upsert.
    useWatchSessionsByPlaylist: () => ({ data: undefined }),
    useUpsertWatchSession: () => ({ mutate: jest.fn() }),
  },
}));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA}>{children}</SafeAreaProvider>;
}

const playlistFixture = {
  id: 1,
  name: "Test playlist",
  game: { id: 1, name: "Test Game", slug: "test-game" },
  creator: { id: 1, name: "Alice", slug: "alice", avatar_url: null },
  videos: [
    { id: 1, youtube_id: "abc123", title: "Video 1", duration_seconds: 600 },
    { id: 2, youtube_id: "def456", title: "Video 2", duration_seconds: 900 },
  ],
};

describe("VideoPlayerScreen — orientation responsive", () => {
  beforeEach(() => {
    useWindowDimensionsSpy.mockReset();
    mockUsePlaylist.mockReset();
    mockUnlockAsync.mockClear();
    mockLockAsync.mockClear();
    mockUsePlaylist.mockReturnValue({ data: playlistFixture, isLoading: false, isError: false });
  });

  it("appelle unlockAsync au mount pour laisser le device tourner", () => {
    useWindowDimensionsSpy.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    render(<VideoPlayerScreen />, { wrapper });
    expect(mockUnlockAsync).toHaveBeenCalled();
  });

  it("rend le player + la liste de vidéos (portrait : layout column)", () => {
    useWindowDimensionsSpy.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    render(<VideoPlayerScreen />, { wrapper });
    // Le player YouTube est présent.
    expect(screen.getByTestId("youtube-iframe")).toBeTruthy();
    // Meta playlist visible.
    expect(screen.getByText("Test Game")).toBeTruthy();
    expect(screen.getByText("Alice")).toBeTruthy();
  });

  it("rend le player + la liste (landscape : layout row 60/40)", () => {
    useWindowDimensionsSpy.mockReturnValue({ width: 844, height: 390, scale: 2, fontScale: 1 });
    render(<VideoPlayerScreen />, { wrapper });
    expect(screen.getByTestId("youtube-iframe")).toBeTruthy();
    expect(screen.getByText("Test Game")).toBeTruthy();
  });

  it("affiche un EmptyState avec bouton Retour si la playlist est introuvable", () => {
    useWindowDimensionsSpy.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    mockUsePlaylist.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<VideoPlayerScreen />, { wrapper });
    expect(screen.getByText("Playlist introuvable")).toBeTruthy();
    expect(screen.getByText("Retour")).toBeTruthy();
  });
});
