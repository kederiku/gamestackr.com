/**
 * Tests du composant PlaylistAccordion (apps/mobile/src/components/PlaylistAccordion.tsx).
 *
 * Couvre :
 *   (1) Replié par défaut, tap sur le header OU le chevron → VideoStackedList rendue,
 *       re-tap → repliée (accessibilityState.expanded suit)
 *   (2) Sous-titre '{n} vidéo(s) · durée' : pluriel correct et somme des duration_seconds
 *   (3) variant='creator' (défaut) → header = creator.name, tap avatar → router.push(/creators/<slug>)
 *   (4) variant='game' → header = game.name, tap image → router.push(/games/<slug>)
 *   (5) slug null → tap sur l'avatar/image ne push PAS
 *   (6) Sélection d'une vidéo dans la liste dépliée → router.push avec pathname + params corrects
 */

import type { components } from "@gamestackr/api-types";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { mockRouter, renderWithProviders } from "./test-utils";

// useColors : retourne les clés consommées par PlaylistAccordion.
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ textMuted: "#888888" }),
}));

// CreatorAvatar : composant natif avec image — stub minimal.
// On utilise du JSX direct (pas React.createElement) pour éviter que le plugin
// NativeWind (react-native-css-interop) n'injecte _ReactNativeCSSInterop dans
// la factory hoistée, ce qui provoquerait une ReferenceError au build Jest.
jest.mock("@/components/CreatorAvatar", () => ({
  CreatorAvatar: ({ name }: { name: string }) => {
    const { Pressable, Text } = require("react-native");
    return (
      <Pressable accessibilityRole="image" accessibilityLabel={`Avatar de ${name}`}>
        <Text>{name}</Text>
      </Pressable>
    );
  },
}));

// GameImage : composant lourd avec assets — stub minimal.
jest.mock("@/components/GameImage", () => ({
  GameImage: ({ name }: { name: string }) => {
    const { Text } = require("react-native");
    return <Text testID="game-image">{name}</Text>;
  },
}));

// VideoStackedList : rend chaque vidéo comme un bouton pressable par titre.
// Capture les props watchedIds/progressByYoutubeId pour vérifier le
// pass-through des indicateurs « vu » / « en cours ».
let lastStackedListProps: {
  watchedIds?: Set<string>;
  progressByYoutubeId?: Map<string, number>;
} | null = null;
jest.mock("@/components/VideoStackedList", () => ({
  VideoStackedList: ({
    videos,
    onSelect,
    watchedIds,
    progressByYoutubeId,
  }: {
    videos: components["schemas"]["Video"][];
    onSelect: (v: components["schemas"]["Video"]) => void;
    watchedIds?: Set<string>;
    progressByYoutubeId?: Map<string, number>;
  }) => {
    lastStackedListProps = { watchedIds, progressByYoutubeId };
    const { Pressable, Text, View } = require("react-native");
    return (
      <View testID="video-stacked-list">
        {videos.map((v) => (
          <Pressable
            key={v.id}
            onPress={() => onSelect(v)}
            accessibilityRole="button"
            accessibilityLabel={v.title}
          >
            <Text>{v.title}</Text>
          </Pressable>
        ))}
      </View>
    );
  },
}));

// useWatchedVideos : branche api/queries (createApiHooks) + auth — hors scope
// du test de l'accordéon, couvert par useWatchedVideos.test.tsx. Contrôlé par
// test pour vérifier le suffixe « X/Y vues » et le pass-through.
const mockUseWatchedVideos = jest.fn();
jest.mock("@/watch/useWatchedVideos", () => ({
  useWatchedVideos: (playlistId: number | undefined) => mockUseWatchedVideos(playlistId),
}));

// requireSlug : retourne le slug s'il existe, throw sinon.
jest.mock("@gamestackr/api-client", () => ({
  requireSlug: (g: { slug?: string }) => {
    if (!g.slug) throw new Error("slug manquant");
    return g.slug;
  },
}));

// Import APRÈS les mocks.
import { PlaylistAccordion } from "@/components/PlaylistAccordion";

// ─── Fixtures ────────────────────────────────────────────────────────────────

type Video = components["schemas"]["Video"];
type Playlist = components["schemas"]["Playlist"];

const video1: Video = {
  id: 1,
  youtube_id: "vid-1",
  title: "Episode 1",
  duration_seconds: 1800,
};

const video2: Video = {
  id: 2,
  youtube_id: "vid-2",
  title: "Episode 2",
  duration_seconds: 2400,
};

// Playlist de base avec variant='creator'.
const playlistCreator: Playlist = {
  id: 10,
  name: "Best of Zelda",
  creator: {
    id: 1,
    name: "MonCreateur",
    slug: "mon-createur",
    channel_url: "https://youtube.com/c/test",
    playlists_count: 5,
    videos_count: 50,
    total_duration_seconds: 50000,
    unique_games_count: 10,
  },
  game: {
    id: 100,
    name: "Zelda TOTK",
    slug: "zelda-totk",
    assets: [],
    genres: [],
    platforms: [],
    primary_age_rating: null,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  },
  videos: [video1, video2],
  videos_count: 2,
  videos_total_seconds: 4200,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
};

// Playlist avec variant='game' (header = game.name).
const playlistGame: Playlist = { ...playlistCreator, id: 20 };

function renderAccordion(props: Partial<React.ComponentProps<typeof PlaylistAccordion>> = {}) {
  return renderWithProviders(<PlaylistAccordion playlist={playlistCreator} {...props} />);
}

describe("PlaylistAccordion", () => {
  beforeEach(() => {
    // mockRouter est remis à zéro automatiquement par jest.setup.ts.
    lastStackedListProps = null;
    mockUseWatchedVideos.mockReset();
    mockUseWatchedVideos.mockReturnValue({
      completed: new Set<string>(),
      inProgress: new Set<string>(),
      progressByYoutubeId: new Map<string, number>(),
    });
  });

  // ─── État replié par défaut ────────────────────────────────────────────────

  it("replié par défaut : VideoStackedList non rendue", () => {
    renderAccordion();
    expect(screen.queryByTestId("video-stacked-list")).toBeNull();
  });

  it("accessibilityState.expanded = false par défaut", () => {
    renderAccordion();
    // Le bouton du header porte accessibilityState.expanded.
    const header = screen.getByRole("button", { name: /MonCreateur/ });
    expect(header.props.accessibilityState.expanded).toBe(false);
  });

  // ─── Tap sur le header déploie la liste ───────────────────────────────────

  it("tap sur le header déploie la VideoStackedList", async () => {
    renderAccordion();
    fireEvent.press(screen.getByRole("button", { name: /MonCreateur/ }));
    await waitFor(() => {
      expect(screen.getByTestId("video-stacked-list")).toBeTruthy();
    });
  });

  it("tap sur le header → accessibilityState.expanded = true", async () => {
    renderAccordion();
    fireEvent.press(screen.getByRole("button", { name: /MonCreateur/ }));
    await waitFor(() => {
      const header = screen.getByRole("button", { name: /MonCreateur/ });
      expect(header.props.accessibilityState.expanded).toBe(true);
    });
  });

  it("tap sur le chevron déploie la VideoStackedList", async () => {
    renderAccordion();
    fireEvent.press(screen.getByRole("button", { name: "Déplier la playlist" }));
    await waitFor(() => {
      expect(screen.getByTestId("video-stacked-list")).toBeTruthy();
    });
  });

  // ─── Re-tap replie la liste ────────────────────────────────────────────────

  it("re-tap sur le header replie la VideoStackedList", async () => {
    renderAccordion();
    // Déplier.
    fireEvent.press(screen.getByRole("button", { name: /MonCreateur/ }));
    await waitFor(() => expect(screen.getByTestId("video-stacked-list")).toBeTruthy());
    // Replier.
    fireEvent.press(screen.getByRole("button", { name: /MonCreateur/ }));
    await waitFor(() => {
      expect(screen.queryByTestId("video-stacked-list")).toBeNull();
    });
  });

  it("re-tap sur le chevron replie la VideoStackedList", async () => {
    renderAccordion();
    fireEvent.press(screen.getByRole("button", { name: "Déplier la playlist" }));
    await waitFor(() => expect(screen.getByTestId("video-stacked-list")).toBeTruthy());

    fireEvent.press(screen.getByRole("button", { name: "Replier la playlist" }));
    await waitFor(() => {
      expect(screen.queryByTestId("video-stacked-list")).toBeNull();
    });
  });

  // ─── Sous-titre pluriel et durée ──────────────────────────────────────────

  it("sous-titre '2 vidéos · durée' (pluriel)", () => {
    renderAccordion();
    // 1800 + 2400 = 4200s → 1h 10min
    expect(screen.getByText("2 vidéos · 1h 10min")).toBeTruthy();
  });

  it("sous-titre '1 vidéo · durée' (singulier)", () => {
    const playlist: Playlist = { ...playlistCreator, videos: [video1] };
    renderAccordion({ playlist });
    // 1800s = 30min
    expect(screen.getByText("1 vidéo · 30 min")).toBeTruthy();
  });

  it("sous-titre '0 vidéo · durée' pour une playlist vide", () => {
    const playlist: Playlist = { ...playlistCreator, videos: [] };
    renderAccordion({ playlist });
    expect(screen.getByText("0 vidéo · 0 min")).toBeTruthy();
  });

  // ─── variant='creator' : header = creator.name, tap avatar → /creators/<slug> ─

  it("variant creator : header affiche creator.name", () => {
    renderAccordion({ variant: "creator" });
    // Le nom apparaît dans le CreatorAvatar stub ET dans le header Text.
    // On vérifie la présence (au moins une occurrence).
    expect(screen.getAllByText("MonCreateur")[0]).toBeTruthy();
  });

  it("variant creator : tap avatar → router.push('/creators/<slug>')", () => {
    renderAccordion({ variant: "creator" });
    // L'avatar Pressable a accessibilityRole="link" dans le composant réel.
    fireEvent.press(screen.getByRole("link", { name: "Voir le profil de MonCreateur" }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith("/creators/mon-createur");
  });

  // ─── variant='game' : header = game.name, tap image → /games/<slug> ─────────

  it("variant game : header affiche game.name", () => {
    renderAccordion({ playlist: playlistGame, variant: "game" });
    // Le nom apparaît dans le GameImage stub ET dans le header Text.
    expect(screen.getAllByText("Zelda TOTK")[0]).toBeTruthy();
  });

  it("variant game : tap image → router.push('/games/<slug>')", () => {
    renderAccordion({ playlist: playlistGame, variant: "game" });
    fireEvent.press(screen.getByRole("link", { name: "Voir la fiche de Zelda TOTK" }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith("/games/zelda-totk");
  });

  // ─── slug absent → tap ne push PAS ───────────────────────────────────────────

  it("creator sans slug → tap avatar ne push PAS", () => {
    const playlist: Playlist = {
      ...playlistCreator,
      creator: { ...playlistCreator.creator, slug: undefined },
    };
    renderAccordion({ playlist, variant: "creator" });
    // accessibilityRole="link" dans le composant réel.
    fireEvent.press(screen.getByRole("link", { name: "Voir le profil de MonCreateur" }));
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  // ─── Sélection d'une vidéo → router.push ─────────────────────────────────────

  it("sélection d'une vidéo dans la liste dépliée → router.push avec pathname + params", async () => {
    renderAccordion();
    // Déplier l'accordéon.
    fireEvent.press(screen.getByRole("button", { name: /MonCreateur/ }));
    await waitFor(() => expect(screen.getByTestId("video-stacked-list")).toBeTruthy());

    // Sélectionner la première vidéo.
    fireEvent.press(screen.getByRole("button", { name: "Episode 1" }));

    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: "10", youtubeId: "vid-1" },
    });
  });

  it("sélection de la deuxième vidéo → params corrects", async () => {
    renderAccordion();
    fireEvent.press(screen.getByRole("button", { name: /MonCreateur/ }));
    await waitFor(() => expect(screen.getByTestId("video-stacked-list")).toBeTruthy());

    fireEvent.press(screen.getByRole("button", { name: "Episode 2" }));

    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: "10", youtubeId: "vid-2" },
    });
  });

  // ─── Indicateurs « vu » : suffixe X/Y vues + pass-through ───────────────────

  it("affiche le suffixe '· X/Y vues' quand au moins une vidéo est vue", () => {
    mockUseWatchedVideos.mockReturnValue({
      completed: new Set(["vid-1"]),
      inProgress: new Set<string>(),
      progressByYoutubeId: new Map([["vid-1", 1750]]),
    });
    renderAccordion();
    expect(screen.getByText("2 vidéos · 1h 10min · 1/2 vues")).toBeTruthy();
  });

  it("pas de suffixe 'vues' quand aucune vidéo n'est vue", () => {
    renderAccordion();
    expect(screen.getByText("2 vidéos · 1h 10min")).toBeTruthy();
    expect(screen.queryByText(/vues/)).toBeNull();
  });

  it("interroge useWatchedVideos avec l'id de la playlist", () => {
    renderAccordion();
    expect(mockUseWatchedVideos).toHaveBeenCalledWith(10);
  });

  it("propage watchedIds et progressByYoutubeId à la VideoStackedList", async () => {
    const completed = new Set(["vid-1"]);
    const progressByYoutubeId = new Map([
      ["vid-1", 1750],
      ["vid-2", 600],
    ]);
    mockUseWatchedVideos.mockReturnValue({
      completed,
      inProgress: new Set(["vid-2"]),
      progressByYoutubeId,
    });
    renderAccordion();
    fireEvent.press(screen.getByRole("button", { name: "Déplier la playlist" }));
    await waitFor(() => expect(screen.getByTestId("video-stacked-list")).toBeTruthy());

    expect(lastStackedListProps?.watchedIds).toBe(completed);
    expect(lastStackedListProps?.progressByYoutubeId).toBe(progressByYoutubeId);
  });
});
