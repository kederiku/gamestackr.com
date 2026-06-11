/**
 * Écran historique (`app/(app)/history.tsx`) — tests de rendu et de logique
 * d'interaction. Pattern calqué sur favorites-screen.test.tsx.
 *
 * On stub `@/api/queries` pour piloter les états (loading / erreur / data),
 * et `useAuthStore` pour basculer entre utilisateur connecté et anonyme.
 * Les composants lourds (ScreenHeader, CreatorAvatar, expo-image) sont mockés
 * pour isoler la logique de l'écran.
 */

import type { components } from "@gamestackr/api-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Alert, type AlertButton } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SAFE_AREA_METRICS } from "./test-utils";

type WatchSession = components["schemas"]["WatchSession"];

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({
    accentTo: "#7c3aed",
    text: "#fff",
    textMuted: "#888",
  }),
}));

jest.mock("@/components/ScreenHeader", () => {
  const { Text } = require("react-native");
  return {
    ScreenHeader: ({ title, trailingNode }: { title?: string; trailingNode?: React.ReactNode }) => (
      <>
        <Text>{title}</Text>
        {trailingNode}
      </>
    ),
  };
});

jest.mock("@/components/CreatorAvatar", () => ({
  CreatorAvatar: () => null,
}));

jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return { Skeleton: (props: Record<string, unknown>) => <View {...props} /> };
});

jest.mock("@/components/Button", () => {
  const { Text, Pressable } = require("react-native");
  return {
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <Pressable onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});

// expo-image : déjà mocké en View dans jest.setup.ts (suffisant ici).

// Mutations pilotées via des jest.fn() accessibles par test.
const mockClearAllMutate = jest.fn();
const mockResetMutate = jest.fn();
const mockRemoveMutate = jest.fn();

// Données de l'historique pilotées depuis chaque test.
const mockUseWatchSessionsHistory = jest.fn();

jest.mock("@/api/queries", () => ({
  api: {
    useWatchSessionsHistory: (opts: unknown) => mockUseWatchSessionsHistory(opts),
    useClearAllWatchSessions: () => ({
      mutate: mockClearAllMutate,
      isPending: false,
    }),
    useResetWatchSession: () => ({
      mutate: mockResetMutate,
      isPending: false,
    }),
    useDeleteWatchSession: () => ({
      mutate: mockRemoveMutate,
      isPending: false,
    }),
  },
}));

// Store auth contrôlé via la valeur mockée.
const mockAuthStatus = { value: "authenticated" };
jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur Zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus.value }),
}));

// ─── Import différé (après les mocks) ────────────────────────────────────────
import HistoryScreen from "@/../app/(app)/history";

// ─── Fixture ─────────────────────────────────────────────────────────────────

function makeSession(overrides: Partial<WatchSession> = {}): WatchSession {
  return {
    id: 1,
    video_pk: 10,
    youtube_id: "yt-abc",
    playlist_id: 5,
    video_title: "Épisode 01 — Le commencement",
    video_thumbnail: "https://img/thumb.jpg",
    duration_seconds: 600,
    ep_num: 1,
    total_episodes: 10,
    game_slug: "zelda",
    game_name: "The Legend of Zelda",
    creator_name: "Alice",
    creator_slug: "alice",
    creator_avatar_url: "",
    progress_seconds: 120,
    completed: false,
    updated_at: "2024-01-01T00:00:00Z",
    ...overrides,
  };
}

function baseHistoryReturn(
  overrides: Partial<{
    data: unknown;
    isLoading: boolean;
    isError: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
  }> = {},
) {
  return {
    data: undefined,
    fetchNextPage: jest.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
    isError: false,
    ...overrides,
  };
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function renderScreen() {
  return render(<HistoryScreen />, { wrapper });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("HistoryScreen", () => {
  beforeEach(() => {
    mockAuthStatus.value = "authenticated";
    mockUseWatchSessionsHistory.mockReset();
    mockClearAllMutate.mockReset();
    mockResetMutate.mockReset();
    mockRemoveMutate.mockReset();
    // État par défaut : authentifié, chargé, sans données.
    mockUseWatchSessionsHistory.mockReturnValue(baseHistoryReturn());
  });

  // ── (1) Utilisateur anonyme ────────────────────────────────────────────────

  it("affiche un EmptyState d'invitation à la connexion pour un utilisateur anonyme", () => {
    mockAuthStatus.value = "unauthenticated";
    renderScreen();
    expect(screen.getByText("Connecte-toi pour voir ton historique")).toBeTruthy();
    expect(screen.getByText("Se connecter")).toBeTruthy();
  });

  it("désactive la query pour un utilisateur anonyme", () => {
    mockAuthStatus.value = "unauthenticated";
    renderScreen();
    // Le hook doit être appelé avec enabled=false.
    const callOpts = mockUseWatchSessionsHistory.mock.calls[0]?.[0];
    expect(callOpts?.enabled).toBe(false);
  });

  it("navigue vers /login quand l'anonyme presse 'Se connecter'", () => {
    const { mockRouter } = require("./test-utils");
    mockAuthStatus.value = "unauthenticated";
    renderScreen();
    fireEvent.press(screen.getByText("Se connecter"));
    expect(mockRouter.push).toHaveBeenCalledWith("/login");
  });

  // ── (2) Tabs ───────────────────────────────────────────────────────────────

  it("passe completed=false au hook sur l'onglet 'En cours' (onglet par défaut)", () => {
    renderScreen();
    const callOpts = mockUseWatchSessionsHistory.mock.calls.at(-1)?.[0];
    expect(callOpts?.completed).toBe(false);
  });

  it("passe completed=true au hook après avoir sélectionné l'onglet 'Terminées'", () => {
    renderScreen();
    fireEvent.press(screen.getByRole("tab", { name: "Terminées" }));
    const callOpts = mockUseWatchSessionsHistory.mock.calls.at(-1)?.[0];
    expect(callOpts?.completed).toBe(true);
  });

  it("passe completed=undefined au hook après avoir sélectionné l'onglet 'Toutes'", () => {
    renderScreen();
    fireEvent.press(screen.getByRole("tab", { name: "Toutes" }));
    const callOpts = mockUseWatchSessionsHistory.mock.calls.at(-1)?.[0];
    expect(callOpts?.completed).toBeUndefined();
  });

  // ── (3) États de chargement / erreur / vide ───────────────────────────────

  it("affiche un skeleton quand isLoading=true", () => {
    mockUseWatchSessionsHistory.mockReturnValue(baseHistoryReturn({ isLoading: true }));
    renderScreen();
    // Le skeleton ne rend pas de texte des sessions.
    expect(screen.queryByText("Épisode 01 — Le commencement")).toBeNull();
    // Le titre de l'écran est quand même affiché.
    expect(screen.getByText("Mon historique")).toBeTruthy();
  });

  it("affiche un EmptyState 'Chargement impossible' quand isError=true", () => {
    mockUseWatchSessionsHistory.mockReturnValue(baseHistoryReturn({ isError: true }));
    renderScreen();
    expect(screen.getByText("Chargement impossible")).toBeTruthy();
  });

  it("affiche le message contextuel de vide pour l'onglet 'En cours'", () => {
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [], count: 0, next: null, previous: null }] },
      }),
    );
    renderScreen();
    expect(screen.getByText("Rien à afficher")).toBeTruthy();
    expect(
      screen.getByText("Tu n'as pas de session en cours. Lance une vidéo pour commencer."),
    ).toBeTruthy();
  });

  it("affiche le message contextuel de vide pour l'onglet 'Terminées'", () => {
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [], count: 0, next: null, previous: null }] },
      }),
    );
    renderScreen();
    fireEvent.press(screen.getByRole("tab", { name: "Terminées" }));
    expect(screen.getByText("Tu n'as terminé aucune vidéo pour l'instant.")).toBeTruthy();
  });

  it("affiche le message contextuel de vide pour l'onglet 'Toutes'", () => {
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [], count: 0, next: null, previous: null }] },
      }),
    );
    renderScreen();
    fireEvent.press(screen.getByRole("tab", { name: "Toutes" }));
    expect(screen.getByText("Aucune session de visionnage.")).toBeTruthy();
  });

  // ── (4) Bouton 'Effacer tout' ──────────────────────────────────────────────

  it("affiche le bouton 'Effacer tout' seulement si authentifié ET total > 0", () => {
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: {
          pages: [
            {
              results: [makeSession()],
              count: 1,
              next: null,
              previous: null,
            },
          ],
        },
      }),
    );
    renderScreen();
    expect(screen.getByLabelText("Effacer tout l'historique")).toBeTruthy();
  });

  it("n'affiche PAS le bouton 'Effacer tout' si total = 0", () => {
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [], count: 0, next: null, previous: null }] },
      }),
    );
    renderScreen();
    expect(screen.queryByLabelText("Effacer tout l'historique")).toBeNull();
  });

  it("n'affiche PAS le bouton 'Effacer tout' pour un utilisateur anonyme", () => {
    mockAuthStatus.value = "unauthenticated";
    renderScreen();
    expect(screen.queryByLabelText("Effacer tout l'historique")).toBeNull();
  });

  it("ouvre une Alert de confirmation et appelle clearAll.mutate() sur validation", async () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: {
          pages: [
            {
              results: [makeSession()],
              count: 1,
              next: null,
              previous: null,
            },
          ],
        },
      }),
    );
    renderScreen();

    fireEvent.press(screen.getByLabelText("Effacer tout l'historique"));

    expect(alertSpy).toHaveBeenCalledWith(
      "Effacer tout l'historique ?",
      expect.any(String),
      expect.arrayContaining([expect.objectContaining({ text: "Effacer tout" })]),
    );

    // Récupère le bouton destructif et le déclenche.
    const buttons = alertSpy.mock.calls[0]?.[2] ?? [];
    const clearBtn = buttons.find((b: AlertButton) => b.text === "Effacer tout");
    clearBtn?.onPress?.();

    expect(mockClearAllMutate).toHaveBeenCalledTimes(1);
    alertSpy.mockRestore();
  });

  // ── (5) HistoryRow — clamp de progression ─────────────────────────────────

  it("clamp progress_seconds négatif à 0 et affiche 0%", () => {
    const session = makeSession({ progress_seconds: -10, duration_seconds: 600, completed: false });
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [session], count: 1, next: null, previous: null }] },
      }),
    );
    renderScreen();
    // 0 / 600 = 0% → badge "0%"
    expect(screen.getByText("0%")).toBeTruthy();
  });

  it("clamp progress_seconds > duration_seconds à duration → 100%", () => {
    const session = makeSession({
      progress_seconds: 700,
      duration_seconds: 600,
      completed: false,
    });
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [session], count: 1, next: null, previous: null }] },
      }),
    );
    renderScreen();
    // 600 / 600 = 100%
    expect(screen.getByText("100%")).toBeTruthy();
  });

  it("affiche 'Vue' pour une session terminée (completed=true)", () => {
    const session = makeSession({ completed: true, progress_seconds: 570, duration_seconds: 600 });
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [session], count: 1, next: null, previous: null }] },
      }),
    );
    renderScreen();
    expect(screen.getByText("Vue")).toBeTruthy();
  });

  // ── (6) Menu ⋮ ─────────────────────────────────────────────────────────────

  it("ouvre un Alert avec 'Recommencer du début' et 'Retirer de l'historique' via le menu ⋮", () => {
    const alertSpy = jest.spyOn(Alert, "alert");
    const session = makeSession({ id: 42, video_title: "Mon épisode" });
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [session], count: 1, next: null, previous: null }] },
      }),
    );
    renderScreen();

    fireEvent.press(screen.getByLabelText("Actions pour Mon épisode"));

    expect(alertSpy).toHaveBeenCalledWith(
      "Mon épisode",
      undefined,
      expect.arrayContaining([
        expect.objectContaining({ text: "Recommencer du début" }),
        expect.objectContaining({ text: "Retirer de l'historique" }),
      ]),
    );

    const buttons = alertSpy.mock.calls[0]?.[2] ?? [];
    const resetBtn = buttons.find((b: AlertButton) => b.text === "Recommencer du début");
    resetBtn?.onPress?.();
    expect(mockResetMutate).toHaveBeenCalledWith(42);

    const removeBtn = buttons.find((b: AlertButton) => b.text === "Retirer de l'historique");
    removeBtn?.onPress?.();
    expect(mockRemoveMutate).toHaveBeenCalledWith(42);

    alertSpy.mockRestore();
  });

  // ── (7) Tap sur une row → navigation ──────────────────────────────────────

  it("navigue vers le lecteur vidéo au tap sur une session", () => {
    const { mockRouter } = require("./test-utils");
    const session = makeSession({
      id: 1,
      playlist_id: 7,
      youtube_id: "yt-xyz",
      video_title: "Mon épisode",
    });
    mockUseWatchSessionsHistory.mockReturnValue(
      baseHistoryReturn({
        data: { pages: [{ results: [session], count: 1, next: null, previous: null }] },
      }),
    );
    renderScreen();

    fireEvent.press(screen.getByLabelText("Reprendre Mon épisode"));

    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: "7", youtubeId: "yt-xyz" },
    });
  });

  // ── (8) Pagination ─────────────────────────────────────────────────────────

  it("appelle fetchNextPage sur onEndReached seulement si hasNextPage && !isFetchingNextPage", () => {
    const fetchNextPage = jest.fn();
    const session = makeSession();
    mockUseWatchSessionsHistory.mockReturnValue({
      ...baseHistoryReturn({
        data: { pages: [{ results: [session], count: 5, next: "url", previous: null }] },
      }),
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage,
    });
    renderScreen();

    const flatList = screen.UNSAFE_getByType(require("react-native").FlatList);
    flatList.props.onEndReached?.();

    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it("n'appelle PAS fetchNextPage si isFetchingNextPage=true", () => {
    const fetchNextPage = jest.fn();
    const session = makeSession();
    mockUseWatchSessionsHistory.mockReturnValue({
      ...baseHistoryReturn({
        data: { pages: [{ results: [session], count: 5, next: "url", previous: null }] },
      }),
      hasNextPage: true,
      isFetchingNextPage: true,
      fetchNextPage,
    });
    renderScreen();

    const flatList = screen.UNSAFE_getByType(require("react-native").FlatList);
    flatList.props.onEndReached?.();

    expect(fetchNextPage).not.toHaveBeenCalled();
  });
});
