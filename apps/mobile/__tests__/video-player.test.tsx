/**
 * Tests de l'écran lecteur (app/(app)/playlists/[id]/videos/[youtubeId].tsx).
 *
 * Couvre :
 *   (1) Orientation : unlockAsync au mount, lockAsync(PORTRAIT_UP) au unmount,
 *       layouts portrait/paysage, loading, playlist introuvable.
 *   (2) Bloc info épisode : eyebrow « Épisode X sur N », titre, description.
 *   (3) Rangée d'actions (parité web) : Partager (Share.share avec l'URL web
 *       canonique), « Sur YouTube » (Linking.openURL watch?v=), toggle
 *       « Lecture auto » persisté dans useDisplayPrefsStore.
 *   (4) Lecture auto : onChangeState("ended") → router.replace vers l'épisode
 *       suivant si autoplayNext ; rien si désactivé.
 *   (5) Note RGPD : lien « En savoir plus » → WebBrowser.openBrowserAsync
 *       (LEGAL_URLS.privacy + #youtube).
 *   (6) Navigation contextuelle : ligne créateur → /creators/<slug>, nom du
 *       jeu → /games/<slug>.
 *   (7) Indicateurs vu/en cours dans la liste d'épisodes — anonyme (store
 *       AsyncStorage du lot B) ET connecté (sessions backend).
 */

import type { ContinueWatchingEntry } from "@gamestackr/api-client";
import { canonicalUrl, LEGAL_URLS } from "@gamestackr/constants";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import * as RN from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { YoutubeIframeRef } from "react-native-youtube-iframe";
import VideoPlayerScreen from "@/../app/(app)/playlists/[id]/videos/[youtubeId]";
import { useAuthStore } from "@/auth/store";
import { useDisplayPrefsStore } from "@/prefs/store";
import { useLocalContinueWatchingStore } from "@/watch/localContinueWatching";
import { fireEvent, mockRouter } from "./test-utils";

// SAFE_AREA_METRICS non utilisé ici : ce test a besoin de métriques iPhone
// réalistes (390×844, insets notch/home) pour tester le layout portrait/paysage.

// spyOn évite le requireActual problématique de jest.mock("react-native", ...).
// Chaque test override les dimensions retournées via mockReturnValue.
const useWindowDimensionsSpy = jest.spyOn(RN, "useWindowDimensions");

let mockYoutubeId = "abc123";
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "1", youtubeId: mockYoutubeId }),
  // Spies globaux de jest.setup.ts — assertables via mockRouter (test-utils).
  useRouter: () => (globalThis as Record<string, unknown>).__mockRouter,
}));

const mockUnlockAsync = jest.fn().mockResolvedValue(undefined);
const mockLockAsync = jest.fn().mockResolvedValue(undefined);
jest.mock("expo-screen-orientation", () => ({
  unlockAsync: () => mockUnlockAsync(),
  lockAsync: (lock: unknown) => mockLockAsync(lock),
  OrientationLock: { PORTRAIT_UP: "PORTRAIT_UP" },
}));

// react-native-youtube-iframe : mock LOCAL (au lieu du forwardRef inerte de
// jest.setup.ts) — capture les props du player sur globalThis pour que les
// tests puissent déclencher onChangeState("ended") (lecture auto).
type MockPlayer = Pick<YoutubeIframeRef, "getCurrentTime" | "getDuration" | "seekTo">;
const mockSeekTo = jest.fn();
const mockReadPosition = jest.fn<Promise<number>, [string]>();
jest.mock("react-native-youtube-iframe", () => {
  const React = require("react") as typeof import("react");
  const { View } = require("react-native") as typeof import("react-native");
  const YoutubeIframe = React.forwardRef<MockPlayer, { videoId: string }>((props, ref) => {
    // Comme la WebView, le lecteur garde la même ref et charge la vidéo
    // suivante dans un effet, après le nettoyage de l'épisode précédent.
    const loadedVideo = React.useRef(props.videoId);
    React.useImperativeHandle(
      ref,
      () => ({
        getCurrentTime: () => mockReadPosition(loadedVideo.current),
        getDuration: async () => 600,
        seekTo: mockSeekTo,
      }),
      [],
    );
    React.useEffect(() => {
      loadedVideo.current = props.videoId;
    }, [props.videoId]);
    (globalThis as Record<string, unknown>).__ytProps = props;
    return React.createElement(View, { testID: "youtube-iframe" });
  });
  return { __esModule: true, default: YoutubeIframe };
});

/** Props capturées du dernier render du player mocké. */
function ytProps() {
  return (globalThis as Record<string, unknown>).__ytProps as {
    onChangeState?: (state: string) => void;
    onReady?: () => void;
  };
}

// FavoriteButton : branche useFavorites (React Query + auth + toast) — hors
// scope du test du player, couvert par favorite-button.test.tsx.
jest.mock("@/components/FavoriteButton", () => ({
  FavoriteButton: () => null,
}));

const mockUsePlaylist = jest.fn();
const mockUseWatchSessionsByPlaylist = jest.fn();
jest.mock("@/api/queries", () => ({
  api: {
    usePlaylist: () => mockUsePlaylist(),
    // Une lecture des sessions alimente la reprise et la liste d'épisodes.
    useWatchSessionsByPlaylist: () => mockUseWatchSessionsByPlaylist(),
    useWatchSessionsContinue: () => ({ data: undefined, isLoading: false }),
    useUpsertWatchSession: () => ({ mutate: jest.fn() }),
    useDeleteWatchSession: () => ({ mutate: jest.fn() }),
    useResetWatchSession: () => ({ mutate: jest.fn() }),
    useClearAllWatchSessions: () => ({ mutate: jest.fn() }),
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

/** Entrée locale valide pour le store continue-watching anonyme — même
 *  pattern que useWatchedVideos.test.tsx. */
function makeLocalEntry(overrides: Partial<ContinueWatchingEntry> = {}): ContinueWatchingEntry {
  return {
    videoId: 2,
    youtubeId: "def456",
    playlistId: 1,
    videoTitle: "Video 2",
    videoThumbnail: "https://img/2.jpg",
    videoDurationSeconds: 900,
    epNum: 2,
    totalEpisodes: 2,
    gameSlug: "test-game",
    gameName: "Test Game",
    creatorName: "Alice",
    creatorSlug: "alice",
    creatorAvatarUrl: null,
    progressSeconds: 0,
    watchedAt: new Date().toISOString(),
    completed: false,
    ...overrides,
  };
}

function setPortrait() {
  useWindowDimensionsSpy.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
}

beforeEach(() => {
  mockYoutubeId = "abc123";
  mockSeekTo.mockClear();
  mockReadPosition.mockReset().mockResolvedValue(42);
  useWindowDimensionsSpy.mockReset();
  mockUsePlaylist.mockReset();
  mockUseWatchSessionsByPlaylist.mockReset();
  mockUnlockAsync.mockClear();
  mockLockAsync.mockClear();
  (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
  mockUsePlaylist.mockReturnValue({ data: playlistFixture, isLoading: false, isError: false });
  mockUseWatchSessionsByPlaylist.mockReturnValue({ data: undefined });
  // États par défaut : visiteur anonyme, store local vide, lecture auto ON
  // (défaut du store — identique au web).
  useAuthStore.setState({ status: "unauthenticated", user: null, sessionExpired: false });
  useLocalContinueWatchingStore.setState({ items: [], hydrated: true });
  useDisplayPrefsStore.setState({ autoplayNext: true });
  delete (globalThis as Record<string, unknown>).__ytProps;
});

describe("VideoPlayerScreen — orientation responsive", () => {
  it("appelle unlockAsync au mount pour laisser le device tourner", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });
    expect(mockUnlockAsync).toHaveBeenCalled();
  });

  it("rend le player + la liste de vidéos (portrait : layout column)", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });
    expect(mockUseWatchSessionsByPlaylist).toHaveBeenCalledTimes(1);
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
    setPortrait();
    mockUsePlaylist.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    render(<VideoPlayerScreen />, { wrapper });
    expect(screen.getByText("Playlist introuvable")).toBeTruthy();
    expect(screen.getByText("Retour")).toBeTruthy();
  });

  it("affiche un spinner (ActivityIndicator) pendant le chargement de la playlist", () => {
    setPortrait();
    mockUsePlaylist.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    render(<VideoPlayerScreen />, { wrapper });

    expect(screen.queryByTestId("youtube-iframe")).toBeNull();
    expect(screen.queryByText("Playlist introuvable")).toBeNull();
    // RNTL ne mappe pas ActivityIndicator sur un rôle ARIA standardisé —
    // on valide via UNSAFE_getAllByType que le composant est effectivement monté.
    // eslint-disable-next-line testing-library/no-node-access
    const { ActivityIndicator } = require("react-native");
    expect(screen.UNSAFE_getAllByType(ActivityIndicator)).toHaveLength(1);
  });

  it("appelle lockAsync(PORTRAIT_UP) au unmount pour restaurer le verrou portrait", () => {
    setPortrait();
    const { unmount } = render(<VideoPlayerScreen />, { wrapper });

    expect(mockLockAsync).not.toHaveBeenCalled();

    unmount();

    expect(mockLockAsync).toHaveBeenCalledWith("PORTRAIT_UP");
  });
});

describe("VideoPlayerScreen — bloc info épisode", () => {
  it("affiche l'eyebrow « Épisode X sur N » et le titre de l'épisode", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });
    expect(screen.getByText("Épisode 1 sur 2")).toBeTruthy();
    // « Video 1 » apparaît dans le bloc meta ET dans la liste d'épisodes.
    expect(screen.getAllByText("Video 1").length).toBeGreaterThanOrEqual(2);
  });

  it("affiche la description (subtitle) quand elle existe", () => {
    setPortrait();
    mockUsePlaylist.mockReturnValue({
      data: {
        ...playlistFixture,
        videos: [
          { ...playlistFixture.videos[0], subtitle: "Une looongue description d'épisode." },
          playlistFixture.videos[1],
        ],
      },
      isLoading: false,
      isError: false,
    });
    render(<VideoPlayerScreen />, { wrapper });
    // La description apparaît dans le bloc meta (complète) ET tronquée dans
    // la ligne de la liste d'épisodes (subtitle de VideoRow).
    expect(
      screen.getAllByText("Une looongue description d'épisode.").length,
    ).toBeGreaterThanOrEqual(1);
  });
});

describe("VideoPlayerScreen — rangée d'actions", () => {
  it("Partager : appelle Share.share avec l'URL web canonique de l'épisode", () => {
    setPortrait();
    const shareSpy = jest
      .spyOn(RN.Share, "share")
      .mockResolvedValue({ action: "sharedAction" } as Awaited<ReturnType<typeof RN.Share.share>>);
    render(<VideoPlayerScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("share-video"));

    expect(shareSpy).toHaveBeenCalledTimes(1);
    const arg = shareSpy.mock.calls[0]?.[0] as { title?: string; message?: string; url?: string };
    expect(arg.title).toBe("Video 1 — Test Game");
    // iOS : champ `url` dédié ; Android : URL intégrée au `message`.
    const sharedUrl = `${arg.url ?? ""}\n${arg.message ?? ""}`;
    expect(sharedUrl).toContain(canonicalUrl("/playlists/1/videos/abc123"));
    shareSpy.mockRestore();
  });

  it("« Sur YouTube » : ouvre watch?v=<id> via Linking.openURL", () => {
    setPortrait();
    const openURLSpy = jest.spyOn(RN.Linking, "openURL").mockResolvedValue(undefined);
    render(<VideoPlayerScreen />, { wrapper });

    fireEvent.press(screen.getByTestId("open-youtube"));

    expect(openURLSpy).toHaveBeenCalledWith("https://www.youtube.com/watch?v=abc123");
    openURLSpy.mockRestore();
  });

  it("toggle « Lecture auto » : bascule et persiste la préférence du store", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });

    expect(screen.getByText("Lecture auto : activée")).toBeTruthy();

    fireEvent.press(screen.getByTestId("autoplay-toggle"));
    expect(useDisplayPrefsStore.getState().autoplayNext).toBe(false);
    expect(screen.getByText("Lecture auto : désactivée")).toBeTruthy();

    fireEvent.press(screen.getByTestId("autoplay-toggle"));
    expect(useDisplayPrefsStore.getState().autoplayNext).toBe(true);
  });

  it("affiche le bouton de signalement de la vidéo", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });
    expect(screen.getByText("Signaler un problème")).toBeTruthy();
  });
});

describe("VideoPlayerScreen — lecture auto (onEnded)", () => {
  it("enchaîne sur l'épisode suivant à la fin si autoplayNext est actif", async () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });

    await act(async () => {
      ytProps().onChangeState?.("ended");
    });

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: "/playlists/[id]/videos/[youtubeId]",
        params: { id: "1", youtubeId: "def456" },
      });
    });
  });

  it("ne navigue PAS à la fin si autoplayNext est désactivé", async () => {
    setPortrait();
    useDisplayPrefsStore.setState({ autoplayNext: false });
    render(<VideoPlayerScreen />, { wrapper });

    await act(async () => {
      ytProps().onChangeState?.("ended");
    });

    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});

describe("VideoPlayerScreen — note RGPD", () => {
  it("« En savoir plus » ouvre la politique de confidentialité ancrée #youtube", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });

    fireEvent.press(screen.getByText("En savoir plus"));

    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(`${LEGAL_URLS.privacy}#youtube`);
  });
});

describe("VideoPlayerScreen — navigation contextuelle", () => {
  it("remplace l'épisode courant quand on choisit une vidéo dans la liste", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });
    fireEvent.press(screen.getByLabelText("Lire la vidéo : Video 2"));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: "1", youtubeId: "def456" },
    });
  });

  it("revient aux onglets après un lien direct vers un épisode introuvable", () => {
    setPortrait();
    mockYoutubeId = "inconnu";
    mockRouter.canGoBack.mockReturnValueOnce(false);
    render(<VideoPlayerScreen />, { wrapper });
    expect(screen.getByText("Vidéo introuvable dans cette playlist")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Retour"));
    expect(mockRouter.replace).toHaveBeenCalledWith("/(app)/(tabs)");
  });

  it("revient à l'écran précédent si l'historique le permet", () => {
    setPortrait();
    mockRouter.canGoBack.mockReturnValueOnce(true);
    render(<VideoPlayerScreen />, { wrapper });
    fireEvent.press(screen.getByLabelText("Retour"));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("tap sur la ligne créateur → router.push('/creators/<slug>')", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });

    fireEvent.press(screen.getByLabelText("Voir le profil de Alice"));

    expect(mockRouter.push).toHaveBeenCalledWith("/creators/alice");
  });

  it("tap sur le nom du jeu → router.push('/games/<slug>')", () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });

    fireEvent.press(screen.getByLabelText("Voir la fiche de Test Game"));

    expect(mockRouter.push).toHaveBeenCalledWith("/games/test-game");
  });
});

describe("VideoPlayerScreen — indicateurs vu/en cours", () => {
  it("anonyme : coche « vu » sur une vidéo complétée du store local", async () => {
    setPortrait();
    useLocalContinueWatchingStore.setState({
      items: [makeLocalEntry({ progressSeconds: 890, completed: true })],
      hydrated: true,
    });
    render(<VideoPlayerScreen />, { wrapper });

    await waitFor(() => {
      expect(screen.getByTestId("video-watched-def456")).toBeTruthy();
    });
  });

  it("anonyme : barre de progression sur une vidéo en cours du store local", async () => {
    setPortrait();
    useLocalContinueWatchingStore.setState({
      items: [makeLocalEntry({ progressSeconds: 450, completed: false })],
      hydrated: true,
    });
    render(<VideoPlayerScreen />, { wrapper });

    await waitFor(() => {
      expect(screen.getByTestId("video-progress-def456")).toBeTruthy();
    });
  });

  it("connecté : coche « vu » depuis les sessions backend", async () => {
    setPortrait();
    useAuthStore.setState({ status: "authenticated", user: null, sessionExpired: false });
    mockUseWatchSessionsByPlaylist.mockReturnValue({
      data: {
        results: [{ youtube_id: "def456", progress_seconds: 890, completed: true }],
        count: 1,
        next: null,
        previous: null,
      },
    });
    render(<VideoPlayerScreen />, { wrapper });

    await waitFor(() => {
      expect(screen.getByTestId("video-watched-def456")).toBeTruthy();
    });
  });
});

describe("VideoPlayerScreen — tracking de progression (anonyme)", () => {
  it("reprend une seule fois sans reculer après un envoi de progression", async () => {
    setPortrait();
    useLocalContinueWatchingStore.setState({
      items: [makeLocalEntry({ videoId: 1, youtubeId: "abc123", progressSeconds: 20 })],
    });
    render(<VideoPlayerScreen />, { wrapper });
    await act(async () => {
      ytProps().onReady?.();
      ytProps().onChangeState?.("playing");
    });
    expect(mockSeekTo.mock.calls).toEqual([[20, true]]);
    expect(useLocalContinueWatchingStore.getState().items[0]?.progressSeconds).toBe(42);
  });

  it("attribue le dernier envoi à l'épisode quitté et démarre le suivi du suivant à la même position", async () => {
    setPortrait();
    const { rerender } = render(<VideoPlayerScreen />, { wrapper });
    expect(useLocalContinueWatchingStore.getState().items).toHaveLength(0);

    mockYoutubeId = "def456";
    await act(async () => {
      rerender(<VideoPlayerScreen />);
    });
    expect(useLocalContinueWatchingStore.getState().items).toMatchObject([
      { videoId: 1, youtubeId: "abc123", epNum: 1, progressSeconds: 42 },
    ]);

    // Le premier envoi du second épisode doit être accepté, même si sa
    // position est identique à la dernière position enregistrée pour le premier.
    await act(async () => {
      ytProps().onChangeState?.("playing");
    });
    expect(useLocalContinueWatchingStore.getState().items).toMatchObject([
      { videoId: 2, youtubeId: "def456", epNum: 2, progressSeconds: 42 },
      { videoId: 1, youtubeId: "abc123", epNum: 1, progressSeconds: 42 },
    ]);
  });

  it("conserve les 75 s du second épisode quand les 42 s du premier arrivent après", async () => {
    setPortrait();
    // On contrôle ici les promesses du lecteur, indépendamment du transport natif.
    let resolveFirst!: (seconds: number) => void;
    const firstPosition = new Promise<number>((resolve) => {
      resolveFirst = resolve;
    });
    mockReadPosition.mockImplementation((loadedId) =>
      loadedId === "abc123" ? firstPosition : Promise.resolve(75),
    );

    const { rerender } = render(<VideoPlayerScreen />, { wrapper });
    act(() => ytProps().onReady?.());
    mockYoutubeId = "def456";
    rerender(<VideoPlayerScreen />);
    expect(mockReadPosition.mock.calls).toEqual([["abc123"]]);

    await act(async () => {
      ytProps().onChangeState?.("playing");
    });
    expect(mockReadPosition.mock.calls).toEqual([["abc123"], ["def456"]]);
    const second = { videoId: 2, youtubeId: "def456", epNum: 2, progressSeconds: 75 };
    expect(useLocalContinueWatchingStore.getState().items).toMatchObject([second]);

    await act(async () => {
      resolveFirst(42);
    });
    const { items } = useLocalContinueWatchingStore.getState();
    expect(items).toHaveLength(2);
    expect(items.find((entry) => entry.videoId === 1)).toMatchObject({
      youtubeId: "abc123",
      epNum: 1,
      progressSeconds: 42,
    });
    expect(items.find((entry) => entry.videoId === 2)).toMatchObject(second);
  });

  it("écrit la progression en local sur la vidéo identifiée par le flush", async () => {
    setPortrait();
    render(<VideoPlayerScreen />, { wrapper });

    // Lecture : le hook lit getCurrentTime (42 s ≥ seuil 15 s) et propage
    // (42, "abc123") — le handler résout la vidéo DANS la playlist via cet id
    // et upserte SON entrée locale (le flush du cleanup d'un switch d'épisode
    // arrive après le re-render : sans cette résolution, la position de
    // l'ancienne vidéo serait attribuée à la nouvelle).
    await act(async () => {
      ytProps().onChangeState?.("playing");
    });

    await waitFor(() => {
      const items = useLocalContinueWatchingStore.getState().items;
      expect(items).toHaveLength(1);
      expect(items[0]).toMatchObject({
        youtubeId: "abc123",
        videoId: 1,
        progressSeconds: 42,
        epNum: 1,
        totalEpisodes: 2,
      });
    });
  });
});
