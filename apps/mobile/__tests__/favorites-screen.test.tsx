/**
 * Écran « Ma file » (`/favorites`) — rendu des deux sections (Jeux / Let's Play),
 * compteur total dans le header, état vide avec CTA « Explorer le catalogue »,
 * fallback miniature ytimg, et support anonyme (plus de mur de connexion : le
 * hook `useFavorites` route local/remote de façon transparente). On stub
 * `useFavorites` (couvert ailleurs) + les composants lourds (ScreenHeader,
 * GameCardGrid) pour cibler la logique de l'écran.
 */

import type { FavoriteEntry } from "@gamestackr/api-client";
import { fireEvent, render, screen } from "@testing-library/react-native";
import FavoritesScreen from "@/../app/(app)/favorites";
import { mockRouter } from "./test-utils";

// expo-router / expo-image : les mocks globaux de jest.setup.ts suffisent
// (expo-image rend une View testID="expo-image" qui propage `source`).

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed", text: "#fff", textMuted: "#888" }),
}));

// ScreenHeader stubé mais rend title + trailingNode (compteur testé ici).
jest.mock("@/components/ScreenHeader", () => {
  const { Text, View } = require("react-native");
  return {
    ScreenHeader: ({ title, trailingNode }: { title?: string; trailingNode?: React.ReactNode }) => (
      <View>
        <Text>{title}</Text>
        {trailingNode ?? null}
      </View>
    ),
  };
});

jest.mock("@/components/GameCardGrid", () => {
  const { Text } = require("react-native");
  return { GameCardGrid: ({ name }: { name: string }) => <Text>{name}</Text> };
});

const mockUseFavorites = jest.fn();
jest.mock("@/favorites/useFavorites", () => ({
  useFavorites: () => mockUseFavorites(),
  favoriteKey: (type: string, id: number) => `${type}:${id}`,
}));

const gameEntry: FavoriteEntry = {
  type: "game",
  targetId: 11,
  addedAt: "",
  serverId: null,
  game: {
    id: 11,
    slug: "zelda",
    name: "The Legend of Zelda",
    assets: [],
  } as unknown as FavoriteEntry["game"],
  video: null,
};

const videoEntry: FavoriteEntry = {
  type: "video",
  targetId: 22,
  addedAt: "",
  serverId: null,
  game: null,
  video: {
    id: 22,
    youtube_id: "yt-1",
    name: "Épisode 1 — Le réveil",
    thumbnail_url: "https://img/1.jpg",
    playlist_id: 5,
    game_name: "The Legend of Zelda",
    game_slug: "zelda",
  },
};

function setFavorites(over: Partial<ReturnType<typeof baseReturn>> = {}) {
  mockUseFavorites.mockReturnValue({ ...baseReturn(), ...over });
}
function baseReturn() {
  return {
    items: [] as FavoriteEntry[],
    isLoading: false,
    isFavorite: () => false,
    toggle: jest.fn(),
    remove: jest.fn(),
    clear: jest.fn(),
  };
}

describe("FavoritesScreen (Ma file)", () => {
  beforeEach(() => {
    mockUseFavorites.mockReset();
  });

  it("rend les deux sections avec leurs favoris", () => {
    setFavorites({ items: [gameEntry, videoEntry] });
    render(<FavoritesScreen />);
    expect(screen.getByText("Jeux")).toBeTruthy();
    expect(screen.getByText("Let's Play")).toBeTruthy();
    expect(screen.getByText("Épisode 1 — Le réveil")).toBeTruthy();
    // Le nom du jeu apparaît dans la grille (GameCardGrid stubbé).
    expect(screen.getAllByText("The Legend of Zelda").length).toBeGreaterThanOrEqual(1);
  });

  it("affiche le compteur total dans le header", () => {
    setFavorites({ items: [gameEntry, videoEntry] });
    render(<FavoritesScreen />);
    expect(screen.getByText("2 favoris")).toBeTruthy();
  });

  it("pas de compteur quand la file est vide", () => {
    setFavorites({ items: [] });
    render(<FavoritesScreen />);
    expect(screen.queryByText(/favori/)).toBeNull();
  });

  it("état vide : CTA « Explorer le catalogue » pousse vers le browse", () => {
    setFavorites({ items: [] });
    render(<FavoritesScreen />);
    expect(screen.getByText("Ta file est vide")).toBeTruthy();

    fireEvent.press(screen.getByText("Explorer le catalogue"));
    expect(mockRouter.push).toHaveBeenCalledWith("/(app)/(tabs)/browse");
  });

  it("anonyme : affiche les favoris (locaux) — plus de mur de connexion", () => {
    // Le hook route local/remote de façon transparente : l'écran rend les
    // items quels qu'ils soient, sans appel à se connecter.
    setFavorites({ items: [gameEntry] });
    render(<FavoritesScreen />);
    expect(screen.queryByText("Connecte-toi pour retrouver ta file")).toBeNull();
    expect(screen.queryByText("Se connecter")).toBeNull();
    expect(screen.getByText("Jeux")).toBeTruthy();
  });

  it("remove est appelé avec (type, targetId) au tap sur le X", () => {
    const remove = jest.fn();
    setFavorites({ items: [gameEntry], remove });
    render(<FavoritesScreen />);

    fireEvent.press(screen.getByLabelText("Retirer The Legend of Zelda de ma file"));
    expect(remove).toHaveBeenCalledWith("game", 11);
  });

  it("miniature vidéo : utilise thumbnail_url quand présent", () => {
    setFavorites({ items: [videoEntry] });
    render(<FavoritesScreen />);
    const image = screen.getByTestId("expo-image");
    expect(image.props.source).toEqual({ uri: "https://img/1.jpg" });
  });

  it("miniature vidéo : fallback ytimg dérivé du youtube_id si absente", () => {
    const noThumb: FavoriteEntry = {
      ...videoEntry,
      video: { ...(videoEntry.video as NonNullable<FavoriteEntry["video"]>), thumbnail_url: "" },
    };
    setFavorites({ items: [noThumb] });
    render(<FavoritesScreen />);
    const image = screen.getByTestId("expo-image");
    expect(image.props.source).toEqual({ uri: "https://i.ytimg.com/vi/yt-1/hqdefault.jpg" });
  });
});
