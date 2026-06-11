/**
 * Écran « Ma file » (`/favorites`) — rendu des deux sections (Jeux / Let's Play),
 * de l'état vide, et de l'appel au login pour un visiteur anonyme (remote-only en
 * Phase B). On stub `useFavorites` (couvert ailleurs) + les composants lourds
 * (ScreenHeader, GameCardGrid, expo-image) pour cibler la logique de l'écran.
 */

import { render, screen } from "@testing-library/react-native";
import FavoritesScreen from "@/../app/(app)/favorites";

// expo-router : le mock global de jest.setup.ts suffit (push n'est pas asserté ici).

// expo-image rendu null pour que les GameCardGrid stubés ne rendent que le Text.
jest.mock("expo-image", () => ({ Image: () => null }));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed", text: "#fff", textMuted: "#888" }),
}));

jest.mock("@/components/ScreenHeader", () => {
  const { Text } = require("react-native");
  return { ScreenHeader: ({ title }: { title?: string }) => <Text>{title}</Text> };
});

jest.mock("@/components/GameCardGrid", () => {
  const { Text } = require("react-native");
  return { GameCardGrid: ({ name }: { name: string }) => <Text>{name}</Text> };
});

const mockUseFavorites = jest.fn();
jest.mock("@/favorites/useFavorites", () => ({
  useFavorites: () => mockUseFavorites(),
}));

const mockAuthStatus = { value: "authenticated" };
jest.mock("@/auth/store", () => ({
  // biome-ignore lint/suspicious/noExplicitAny: sélecteur zustand stubbé
  useAuthStore: (selector: any) => selector({ status: mockAuthStatus.value }),
}));

const gameFav = {
  id: 1,
  game: { id: 11, slug: "zelda", name: "The Legend of Zelda", assets: [] },
};
const videoFav = {
  id: 2,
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
    items: [],
    games: [] as unknown[],
    videos: [] as unknown[],
    isLoading: false,
    isFavorite: () => false,
    toggle: jest.fn(),
    remove: jest.fn(),
  };
}

describe("FavoritesScreen (Ma file)", () => {
  beforeEach(() => {
    mockUseFavorites.mockReset();
    mockAuthStatus.value = "authenticated";
  });

  it("rend les deux sections avec leurs favoris", () => {
    setFavorites({ games: [gameFav], videos: [videoFav] });
    render(<FavoritesScreen />);
    expect(screen.getByText("Jeux")).toBeTruthy();
    expect(screen.getByText("Let's Play")).toBeTruthy();
    expect(screen.getByText("Épisode 1 — Le réveil")).toBeTruthy();
    // Le nom du jeu apparaît dans la grille (GameCardGrid stubbé).
    expect(screen.getAllByText("The Legend of Zelda").length).toBeGreaterThanOrEqual(1);
  });

  it("affiche l'état vide quand l'utilisateur n'a aucun favori", () => {
    setFavorites({ games: [], videos: [] });
    render(<FavoritesScreen />);
    expect(screen.getByText("Ta file est vide")).toBeTruthy();
    expect(screen.queryByText("Jeux")).toBeNull();
  });

  it("pousse l'anonyme au login (pas de file locale en v1)", () => {
    mockAuthStatus.value = "unauthenticated";
    setFavorites({ games: [], videos: [] });
    render(<FavoritesScreen />);
    expect(screen.getByText("Connecte-toi pour retrouver ta file")).toBeTruthy();
    expect(screen.getByText("Se connecter")).toBeTruthy();
  });
});
