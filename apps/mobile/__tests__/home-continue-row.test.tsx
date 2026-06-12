/**
 * Tests de la row « Continue à regarder » (src/components/HomeContinueRow.tsx)
 * — miroir de apps/web/src/components/home/ContinueWatching.tsx :
 *   (1) skeleton pendant le 1ᵉʳ chargement (isLoading && vide)
 *   (2) rendu null si vide (rien en cours)
 *   (3) richesse des cards : temps restant (computeWatchProgress), label
 *       « NN% · Reprendre », badge EP, avatar creator
 *   (4) tap card → lecteur /playlists/[id]/videos/[youtubeId]
 *   (5) menu ⋮ (Alert) : « Recommencer du début » → reset + navigation
 *       lecteur ; « Retirer de la liste » → remove
 */

import type { ContinueWatchingEntry } from "@gamestackr/api-client";
import { fireEvent, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { mockRouter, renderWithProviders } from "./test-utils";

// ─── Stubs ────────────────────────────────────────────────────────────────────

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed", textMuted: "#888", text: "#fff" }),
}));

// useContinueWatching : surface unifiée pilotée par test.
const mockRemove = jest.fn();
const mockReset = jest.fn();
let mockContinueResult: { items: ContinueWatchingEntry[]; isLoading: boolean };

jest.mock("@/watch/useContinueWatching", () => ({
  useContinueWatching: () => ({
    ...mockContinueResult,
    add: jest.fn(),
    remove: mockRemove,
    updateProgress: jest.fn(),
    reset: mockReset,
    clear: jest.fn(),
  }),
}));

jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return { Skeleton: () => <View testID="skeleton" /> };
});

// CreatorAvatar : stub marqueur pour vérifier nom + avatarUrl transmis.
jest.mock("@/components/CreatorAvatar", () => {
  const { Text } = require("react-native");
  return {
    CreatorAvatar: ({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) => (
      <Text testID="creator-avatar">{`${name}:${avatarUrl ?? "fallback"}`}</Text>
    ),
  };
});

// Import APRÈS les mocks.
import { HomeContinueRow } from "@/components/HomeContinueRow";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeEntry(overrides: Partial<ContinueWatchingEntry> = {}): ContinueWatchingEntry {
  return {
    videoId: 10,
    youtubeId: "yt-a",
    playlistId: 5,
    videoTitle: "Épisode 04",
    videoThumbnail: "https://img/1.jpg",
    videoDurationSeconds: 600,
    epNum: 4,
    totalEpisodes: 10,
    gameSlug: "zelda",
    gameName: "Zelda",
    creatorName: "Alice",
    creatorSlug: "alice",
    creatorAvatarUrl: null,
    progressSeconds: 150,
    watchedAt: "2026-06-01T00:00:00Z",
    completed: false,
    ...overrides,
  };
}

describe("HomeContinueRow", () => {
  beforeEach(() => {
    mockRemove.mockReset();
    mockReset.mockReset();
    mockContinueResult = { items: [], isLoading: false };
    jest.restoreAllMocks();
  });

  // ─── États ──────────────────────────────────────────────────────────────────

  it("skeleton pendant le 1ᵉʳ chargement (isLoading && vide)", () => {
    mockContinueResult = { items: [], isLoading: true };
    renderWithProviders(<HomeContinueRow />);
    expect(screen.getByTestId("continue-skeleton")).toBeTruthy();
    expect(screen.queryByText("Continue à regarder")).toBeNull();
  });

  it("rendu null si vide et pas en chargement", () => {
    mockContinueResult = { items: [], isLoading: false };
    renderWithProviders(<HomeContinueRow />);
    expect(screen.queryByTestId("continue-skeleton")).toBeNull();
    expect(screen.queryByText("Continue à regarder")).toBeNull();
  });

  it("items présents → header avec eyebrow + compteur", () => {
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);
    expect(screen.getByText("Continue à regarder")).toBeTruthy();
    expect(screen.getByText("Reprends là où tu t'étais arrêté")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
  });

  // ─── Richesse des cards ─────────────────────────────────────────────────────

  it("card : temps restant via computeWatchProgress (600s, vu 150s → « 7 min restantes »)", () => {
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);
    // 600 - 150 = 450s → formatDurationLong = "7 min".
    expect(screen.getByText("7 min restantes")).toBeTruthy();
  });

  it("card : pourcentage textuel « 25% · Reprendre »", () => {
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);
    expect(screen.getByText("25% · Reprendre")).toBeTruthy();
  });

  it("card : badge épisode zéro-paddé « EP 04 »", () => {
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);
    expect(screen.getByText("EP 04")).toBeTruthy();
  });

  it("card : avatar creator avec fallback (avatarUrl null)", () => {
    mockContinueResult = { items: [makeEntry({ creatorAvatarUrl: null })], isLoading: false };
    renderWithProviders(<HomeContinueRow />);
    expect(screen.getByTestId("creator-avatar").props.children).toBe("Alice:fallback");
    expect(screen.getByText("Alice")).toBeTruthy();
  });

  it("card : avatar creator avec URL quand disponible", () => {
    mockContinueResult = {
      items: [makeEntry({ creatorAvatarUrl: "https://img/avatar.jpg" })],
      isLoading: false,
    };
    renderWithProviders(<HomeContinueRow />);
    expect(screen.getByTestId("creator-avatar").props.children).toBe(
      "Alice:https://img/avatar.jpg",
    );
  });

  // ─── Navigation ─────────────────────────────────────────────────────────────

  it("tap card → push vers le lecteur /playlists/[id]/videos/[youtubeId]", () => {
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);
    fireEvent.press(screen.getByLabelText("Reprendre Épisode 04"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: "5", youtubeId: "yt-a" },
    });
  });

  // ─── Menu ⋮ (Alert) ─────────────────────────────────────────────────────────

  it("menu ⋮ : ouvre une Alert avec « Recommencer du début » et « Retirer de la liste »", () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);

    fireEvent.press(screen.getByLabelText("Actions pour Épisode 04"));

    expect(alertSpy).toHaveBeenCalledWith(
      "Épisode 04",
      undefined,
      expect.arrayContaining([
        expect.objectContaining({ text: "Recommencer du début" }),
        expect.objectContaining({ text: "Retirer de la liste" }),
      ]),
    );
  });

  it("« Recommencer du début » → reset(youtubeId) PUIS navigation lecteur", () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);

    fireEvent.press(screen.getByLabelText("Actions pour Épisode 04"));
    const buttons = alertSpy.mock.calls[0]?.[2] ?? [];
    buttons.find((b: AlertButton) => b.text === "Recommencer du début")?.onPress?.();

    expect(mockReset).toHaveBeenCalledWith("yt-a");
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: "5", youtubeId: "yt-a" },
    });
  });

  it("« Retirer de la liste » → remove(youtubeId), pas de navigation", () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    mockContinueResult = { items: [makeEntry()], isLoading: false };
    renderWithProviders(<HomeContinueRow />);

    fireEvent.press(screen.getByLabelText("Actions pour Épisode 04"));
    const buttons = alertSpy.mock.calls[0]?.[2] ?? [];
    buttons.find((b: AlertButton) => b.text === "Retirer de la liste")?.onPress?.();

    expect(mockRemove).toHaveBeenCalledWith("yt-a");
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
