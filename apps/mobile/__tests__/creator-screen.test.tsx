/**
 * Tests de l'écran créateur (app/(app)/creators/[slug].tsx) au niveau écran.
 *
 * Gaps couverts (index 66 de l'audit mobile-coverage) :
 * (1) slug absent → <Redirect href='/(app)/(tabs)' />
 * (2) isCreatorLoading → skeleton
 * (3) isError ou creator null → EmptyState 'Créateur introuvable'
 * (4) creator sans channel_url → pas de bouton 'Voir sur YouTube'
 *     creator avec channel_url → tap ouvre Linking.openURL(channel_url)
 * (5) lock anti-double-fire handleEndReached : deux appels consécutifs pendant
 *     que fetchNextPage est pending → fetchNextPage appelé une seule fois ;
 *     pas d'appel si hasNextPage=false
 * (6) playlists vides + !loading → EmptyState 'Aucune playlist'
 *     isPlaylistsError → 'Erreur de chargement'
 * (7) compteur 'n+ playlists' avec '+' seulement si hasNextPage
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

// ─── expo-router ─────────────────────────────────────────────────────────────
let mockSlug: string | undefined = "pokimane";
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
// usePlaylistsByCreatorInfinite forwarde ses args : les tests de tri/filtre
// assertent le mapping UI → params (`ordering` / `gameId`) du dernier appel.
const mockUseCreator = jest.fn();
const mockUsePlaylistsByCreatorInfinite = jest.fn();
const mockUseCreatorGames = jest.fn();
jest.mock("@/api/queries", () => ({
  api: {
    useCreator: () => mockUseCreator(),
    usePlaylistsByCreatorInfinite: (creatorId: unknown, params: unknown) =>
      mockUsePlaylistsByCreatorInfinite(creatorId, params),
    useCreatorGames: (slug: unknown) => mockUseCreatorGames(slug),
  },
}));

// ─── Stubs pour les dépendances de rendu ─────────────────────────────────────
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({
    accentTo: "#7c3aed",
    text: "#fff",
    textMuted: "#a3a3a3",
    textDim: "#525252",
    bgChip: "#262626",
    bgChipActive: "#333",
    bgElevated: "#171717",
    success: "#22c55e",
  }),
  useShadow: () => ({}),
}));

jest.mock("@/components/ScreenHeader", () => ({
  ScreenHeader: () => null,
}));

jest.mock("@/components/CreatorAvatar", () => ({
  CreatorAvatar: () => null,
}));

jest.mock("@/components/PlaylistAccordion", () => ({
  PlaylistAccordion: () => null,
}));

jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return { Skeleton: () => <View testID="skeleton" /> };
});

jest.mock("@/lib/haptics", () => ({
  tapLight: jest.fn(),
}));

// reanimated — identique au setup global mais avec useAnimatedScrollHandler stub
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
import CreatorScreen from "../app/(app)/creators/[slug]";

function renderScreen() {
  function Wrapper({ children }: { children: ReactNode }) {
    return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
  }
  return render(<CreatorScreen />, { wrapper: Wrapper });
}

const baseCreator = {
  id: 1,
  slug: "pokimane",
  name: "Pokimane",
  avatar_url: null,
  channel_url: null,
};

const basePlaylistsState = {
  data: undefined,
  isError: false,
  fetchNextPage: jest.fn(),
  hasNextPage: false,
  isFetchingNextPage: false,
  isLoading: false,
};

describe("CreatorScreen", () => {
  beforeEach(() => {
    mockSlug = "pokimane";
    mockUseCreator.mockReset();
    mockUsePlaylistsByCreatorInfinite.mockReset();
    mockUseCreatorGames.mockReset();
    mockUseCreator.mockReturnValue({
      data: baseCreator,
      isLoading: false,
      isError: false,
    });
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({ ...basePlaylistsState });
    mockUseCreatorGames.mockReturnValue({ data: undefined });
  });

  // ─── (1) Slug absent ────────────────────────────────────────────────────────
  it("rend un Redirect vers '/(app)/(tabs)' quand le slug est absent", () => {
    mockSlug = undefined;
    renderScreen();
    expect(screen.getByTestId("redirect-/(app)/(tabs)")).toBeTruthy();
  });

  // ─── (2) Loading ────────────────────────────────────────────────────────────
  it("affiche un skeleton pendant le chargement du créateur", () => {
    mockUseCreator.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    });
    renderScreen();
    expect(screen.getAllByTestId("skeleton").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Créateur introuvable")).toBeNull();
  });

  // ─── (3) Erreur / creator null ──────────────────────────────────────────────
  it("affiche 'Créateur introuvable' quand isError=true", () => {
    mockUseCreator.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    });
    renderScreen();
    expect(screen.getByText("Créateur introuvable")).toBeTruthy();
  });

  it("affiche 'Créateur introuvable' quand creator est null (données absentes)", () => {
    mockUseCreator.mockReturnValue({
      data: null,
      isLoading: false,
      isError: false,
    });
    renderScreen();
    expect(screen.getByText("Créateur introuvable")).toBeTruthy();
  });

  // ─── (4) Bouton YouTube ──────────────────────────────────────────────────────
  it("n'affiche PAS le bouton 'Voir sur YouTube' quand channel_url est null", () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, channel_url: null },
      isLoading: false,
      isError: false,
    });
    renderScreen();
    expect(screen.queryByText("Voir sur YouTube")).toBeNull();
  });

  it("affiche le bouton 'Voir sur YouTube' quand channel_url est défini", () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, channel_url: "https://youtube.com/@pokimane" },
      isLoading: false,
      isError: false,
    });
    renderScreen();
    expect(screen.getByText("Voir sur YouTube")).toBeTruthy();
  });

  it("ouvre Linking.openURL avec channel_url au tap sur 'Voir sur YouTube'", async () => {
    const openURLSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, channel_url: "https://youtube.com/@pokimane" },
      isLoading: false,
      isError: false,
    });
    renderScreen();
    fireEvent.press(screen.getByText("Voir sur YouTube"));
    await waitFor(() => {
      expect(openURLSpy).toHaveBeenCalledWith("https://youtube.com/@pokimane");
    });
    openURLSpy.mockRestore();
  });

  // ─── (5) Lock anti-double-fire sur handleEndReached ─────────────────────────
  it("n'appelle fetchNextPage qu'une seule fois sur deux onEndReached rapides", async () => {
    const fetchNextPageMock = jest.fn(() => new Promise(() => {})); // pending
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage: fetchNextPageMock,
      data: { pages: [{ results: [] }] },
    });
    renderScreen();
    const list = screen.getByTestId("creator-flatlist");
    // Deux appels rapides simulent le double-fire iOS
    fireEvent(list, "endReached");
    fireEvent(list, "endReached");
    await waitFor(() => {
      expect(fetchNextPageMock).toHaveBeenCalledTimes(1);
    });
  });

  it("n'appelle PAS fetchNextPage si hasNextPage=false", () => {
    const fetchNextPageMock = jest.fn();
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      hasNextPage: false,
      fetchNextPage: fetchNextPageMock,
      data: { pages: [{ results: [] }] },
    });
    renderScreen();
    const list = screen.getByTestId("creator-flatlist");
    fireEvent(list, "endReached");
    expect(fetchNextPageMock).not.toHaveBeenCalled();
  });

  // ─── (6) États des playlists ─────────────────────────────────────────────────
  it("affiche 'Aucune playlist' quand la liste est vide et le chargement terminé", () => {
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      data: { pages: [{ results: [] }] },
    });
    renderScreen();
    expect(screen.getByText("Aucune playlist")).toBeTruthy();
  });

  it("affiche 'Erreur de chargement' quand isPlaylistsError=true", () => {
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      isError: true,
      data: undefined,
    });
    renderScreen();
    expect(screen.getByText("Erreur de chargement")).toBeTruthy();
  });

  // ─── (7) Compteur de playlists ───────────────────────────────────────────────
  it("affiche 'N playlists' sans '+' quand hasNextPage=false", () => {
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      hasNextPage: false,
      data: {
        pages: [
          {
            results: [
              { id: 1, name: "P1", creator: baseCreator, videos: [] },
              { id: 2, name: "P2", creator: baseCreator, videos: [] },
            ],
          },
        ],
      },
    });
    renderScreen();
    // "2 playlists" sans "+"
    expect(screen.getByText(/^2 playlists?$/)).toBeTruthy();
  });

  it("affiche 'N+ playlists' avec '+' quand hasNextPage=true", () => {
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      hasNextPage: true,
      data: {
        pages: [
          {
            results: [
              { id: 1, name: "P1", creator: baseCreator, videos: [] },
              { id: 2, name: "P2", creator: baseCreator, videos: [] },
            ],
          },
        ],
      },
    });
    renderScreen();
    // "2+ playlists"
    expect(screen.getByText(/2\+ playlists?/)).toBeTruthy();
  });

  // ─── (8) Stats banner (finding 34) ───────────────────────────────────────────
  it("affiche le stats banner playlists / vidéos / durée / jeux", () => {
    mockUseCreator.mockReturnValue({
      data: {
        ...baseCreator,
        playlists_count: 5,
        videos_count: 25,
        total_duration_seconds: 7200,
        unique_games_count: 12,
      },
      isLoading: false,
      isError: false,
    });
    renderScreen();
    const banner = within(screen.getByTestId("creator-stat-banner"));
    expect(banner.getByText("5")).toBeTruthy();
    expect(banner.getByText("Playlists")).toBeTruthy();
    expect(banner.getByText("25")).toBeTruthy();
    expect(banner.getByText("Vidéos")).toBeTruthy();
    expect(banner.getByText("2h")).toBeTruthy();
    expect(banner.getByText("Durée")).toBeTruthy();
    expect(banner.getByText("12")).toBeTruthy();
    expect(banner.getByText("Jeux")).toBeTruthy();
  });

  it("masque le stats banner quand toutes les stats sont nulles", () => {
    // baseCreator n'a aucun count → graceful empty (pas de section vide).
    renderScreen();
    expect(screen.queryByTestId("creator-stat-banner")).toBeNull();
  });

  // ─── (9) Tri des playlists (finding 32) ──────────────────────────────────────
  it("tri par défaut « Récents » → pas de param ordering envoyé", () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, playlists_count: 3 },
      isLoading: false,
      isError: false,
    });
    renderScreen();
    const [, params] = mockUsePlaylistsByCreatorInfinite.mock.calls.at(-1) ?? [];
    expect(params).toEqual(expect.objectContaining({ ordering: undefined, gameId: null }));
  });

  it("sélectionner « Durée » envoie ordering=-total_duration_seconds", async () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, playlists_count: 3 },
      isLoading: false,
      isError: false,
    });
    renderScreen();

    fireEvent.press(screen.getByTestId("playlist-sort-trigger"));
    fireEvent.press(await screen.findByText("Durée"));

    await waitFor(() => {
      const [, params] = mockUsePlaylistsByCreatorInfinite.mock.calls.at(-1) ?? [];
      expect(params).toEqual(expect.objectContaining({ ordering: "-total_duration_seconds" }));
    });
  });

  it("sélectionner « A → Z » envoie ordering=game__name", async () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, playlists_count: 3 },
      isLoading: false,
      isError: false,
    });
    renderScreen();

    fireEvent.press(screen.getByTestId("playlist-sort-trigger"));
    fireEvent.press(await screen.findByText("A → Z"));

    await waitFor(() => {
      const [, params] = mockUsePlaylistsByCreatorInfinite.mock.calls.at(-1) ?? [];
      expect(params).toEqual(expect.objectContaining({ ordering: "game__name" }));
    });
  });

  // ─── (10) Filtre par jeu (findings 33/77) ───────────────────────────────────
  const twoGames = [
    { id: 100, name: "Zelda TOTK", slug: "zelda-totk" },
    { id: 101, name: "Mario Odyssey", slug: "mario-odyssey" },
  ];

  it("sélectionner un jeu câble gameId sur le hook et affiche le banner « Filtré »", async () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, playlists_count: 3 },
      isLoading: false,
      isError: false,
    });
    mockUseCreatorGames.mockReturnValue({ data: twoGames });
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      data: { pages: [{ results: [], count: 2 }] },
    });
    renderScreen();

    fireEvent.press(screen.getByTestId("game-filter-trigger"));
    fireEvent.press(await screen.findByText("Zelda TOTK"));

    await waitFor(() => {
      const [, params] = mockUsePlaylistsByCreatorInfinite.mock.calls.at(-1) ?? [];
      expect(params).toEqual(expect.objectContaining({ gameId: 100 }));
    });
    const banner = within(screen.getByTestId("game-filter-banner"));
    expect(banner.getByText("Zelda TOTK")).toBeTruthy();
  });

  it("« Tout afficher » retire le filtre (gameId=null) et masque le banner", async () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, playlists_count: 3 },
      isLoading: false,
      isError: false,
    });
    mockUseCreatorGames.mockReturnValue({ data: twoGames });
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      data: { pages: [{ results: [], count: 2 }] },
    });
    renderScreen();

    fireEvent.press(screen.getByTestId("game-filter-trigger"));
    fireEvent.press(await screen.findByText("Zelda TOTK"));
    await waitFor(() => expect(screen.getByTestId("game-filter-banner")).toBeTruthy());

    fireEvent.press(screen.getByText("Tout afficher"));

    await waitFor(() => {
      const [, params] = mockUsePlaylistsByCreatorInfinite.mock.calls.at(-1) ?? [];
      expect(params).toEqual(expect.objectContaining({ gameId: null }));
    });
    expect(screen.queryByTestId("game-filter-banner")).toBeNull();
  });

  it("filtre actif + zéro résultat → empty « Aucune playlist ne correspond » + retrait", async () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, playlists_count: 3 },
      isLoading: false,
      isError: false,
    });
    mockUseCreatorGames.mockReturnValue({ data: twoGames });
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      data: { pages: [{ results: [], count: 0 }] },
    });
    renderScreen();

    fireEvent.press(screen.getByTestId("game-filter-trigger"));
    fireEvent.press(await screen.findByText("Zelda TOTK"));

    expect(await screen.findByText("Aucune playlist ne correspond")).toBeTruthy();
    fireEvent.press(screen.getByText("Retirer le filtre"));
    await waitFor(() => {
      const [, params] = mockUsePlaylistsByCreatorInfinite.mock.calls.at(-1) ?? [];
      expect(params).toEqual(expect.objectContaining({ gameId: null }));
    });
  });

  it("masque le trigger de filtre quand le créateur ne couvre qu'un seul jeu", () => {
    mockUseCreator.mockReturnValue({
      data: { ...baseCreator, playlists_count: 3 },
      isLoading: false,
      isError: false,
    });
    mockUseCreatorGames.mockReturnValue({ data: [twoGames[0]] });
    renderScreen();
    expect(screen.queryByTestId("game-filter-trigger")).toBeNull();
  });

  // ─── (11) Empty state CTA (finding 35) ───────────────────────────────────────
  it("créateur sans aucune playlist : CTA « Explorer le catalogue » → browse", () => {
    // playlists_count absent/0 → empty global (pas le cas « filtre exclut tout »).
    mockUsePlaylistsByCreatorInfinite.mockReturnValue({
      ...basePlaylistsState,
      data: { pages: [{ results: [] }] },
    });
    renderScreen();

    expect(screen.getByText("Aucune playlist")).toBeTruthy();
    fireEvent.press(screen.getByText("Explorer le catalogue"));
    expect(mockRouter.push).toHaveBeenCalledWith("/(app)/(tabs)/browse");
  });
});
