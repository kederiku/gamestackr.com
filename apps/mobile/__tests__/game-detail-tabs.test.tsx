import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TabAbout } from "@/components/game-detail/TabAbout";
import { TabPlaylists } from "@/components/game-detail/TabPlaylists";
import { TabVersions } from "@/components/game-detail/TabVersions";

// Mock expo-router : router.push n'est pas testé directement ici (les
// chips/Link mobile passent par useRouter qu'on stub).
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

// Mock @/api/queries : fournit usePlaylistsByGame + useCountries minimaux,
// sans toucher au fetcher. Les tests qui veulent contrôler le retour
// data/isLoading le redéfinissent via mockReturnValue.
// Type explicite : `data` peut être `undefined` (loading) ou un objet avec
// des `results` typés permissivement — `mockReturnValue` doit pouvoir
// passer n'importe quel shape de playlist.
interface MockPlaylistsByGameResult {
  data: { results: unknown[] } | undefined;
  isLoading: boolean;
}
const mockUsePlaylistsByGame = jest.fn<MockPlaylistsByGameResult, []>(() => ({
  data: { results: [] },
  isLoading: false,
}));
jest.mock("@/api/queries", () => ({
  api: {
    usePlaylistsByGame: () => mockUsePlaylistsByGame(),
    useCountries: jest.fn(() => ({ data: [] })),
  },
}));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    </SafeAreaProvider>
  );
}

// biome-ignore lint/suspicious/noExplicitAny: helper de fixture — forme minimale exigée par chaque composant
const buildGame = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  slug: "test-game",
  name: "Test Game",
  description: "desc",
  category: "MAIN_GAME",
  genres: [],
  franchises: [],
  tags: [],
  companies: [],
  releases: [],
  age_ratings: [],
  assets: [],
  children: [],
  ...overrides,
});

// ---------------------------------------------------------------------------
// TabAbout
// ---------------------------------------------------------------------------

describe("TabAbout (mobile)", () => {
  it("rend le bouton 'Signaler une erreur' en tête de l'onglet (visible sans scroll)", () => {
    render(<TabAbout game={buildGame({ id: 42, name: "Hollow Knight" })} />, { wrapper });
    // ReportButton expose testID="report-button" + accessibilityLabel — on cible
    // le testID pour ne pas dépendre du libellé exact qui change selon la cible.
    expect(screen.getByTestId("report-button")).toBeTruthy();
    expect(screen.getByLabelText("Signaler une erreur")).toBeTruthy();
  });

  it("affiche les sections Genres / Franchise / Tags si non vides", () => {
    const game = buildGame({
      genres: [{ id: 1, name: "RPG", slug: "rpg" }],
      franchises: [{ id: 2, name: "The Witcher", slug: "the-witcher" }],
      tags: [{ id: 3, name: "Histoire", slug: "histoire" }],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("Genres")).toBeTruthy();
    expect(screen.getByText("RPG")).toBeTruthy();
    expect(screen.getByText("The Witcher")).toBeTruthy();
    expect(screen.getByText("Histoire")).toBeTruthy();
  });

  it("rend la section DLC & extensions quand children fourni", () => {
    const game = buildGame({
      children: [
        { id: 10, slug: "dlc-1", name: "DLC One", category: "DLC" },
        { id: 11, slug: "exp-1", name: "Big Expansion", category: "EXPANSION" },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("DLC & extensions")).toBeTruthy();
    expect(screen.getByText("DLC One")).toBeTruthy();
    expect(screen.getByText("Big Expansion")).toBeTruthy();
  });

  // ---------------- Section "Aussi connu sous" ----------------

  it("groupe les alias par catégorie : Acronymes / Dans d'autres langues / Anciennement", () => {
    const game = buildGame({
      name: "Baldur's Gate 3",
      alternative_names: [
        { name: "BG3", kind: "ALIAS", language: "", comment: "" },
        { name: "Baldur's Gate III", kind: "LOCALIZED", language: "fr", comment: "" },
        {
          name: "Baldur's Gate III: Beta",
          kind: "HISTORICAL",
          language: "",
          comment: "Build pré-release",
        },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("Aussi connu sous")).toBeTruthy();
    // Les 3 sous-titres sémantiques
    expect(screen.getByText("Acronymes")).toBeTruthy();
    expect(screen.getByText("Dans d'autres langues")).toBeTruthy();
    expect(screen.getByText("Anciennement")).toBeTruthy();
  });

  it("rend les ALIAS en pills compactes (sans badge kind, implicite par la sous-section)", () => {
    const game = buildGame({
      alternative_names: [
        { name: "BG3", kind: "ALIAS", language: "", comment: "" },
        { name: "RDR2", kind: "ALIAS", language: "", comment: "" },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("BG3")).toBeTruthy();
    expect(screen.getByText("RDR2")).toBeTruthy();
    // Pas de badge "Alias" rendu : la sous-section "Acronymes" donne le contexte
    expect(screen.queryByText("Alias")).toBeNull();
  });

  it("rend les LOCALIZATIONS avec guillemets typographiques + meta lowercase", () => {
    const game = buildGame({
      alternative_names: [
        {
          name: "Wiedźmin 3: Dziki Gon",
          kind: "ORIGINAL",
          language: "pl",
          comment: "Titre polonais original",
        },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("« Wiedźmin 3: Dziki Gon »")).toBeTruthy();
    expect(screen.getByText(/nom original.*pl/i)).toBeTruthy();
    expect(screen.getByText(/Titre polonais original/i)).toBeTruthy();
  });

  it("ne rend que la sous-section Acronymes quand seuls des ALIAS existent", () => {
    const game = buildGame({
      alternative_names: [{ name: "BG3", kind: "ALIAS", language: "", comment: "" }],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("Acronymes")).toBeTruthy();
    expect(screen.queryByText("Dans d'autres langues")).toBeNull();
    expect(screen.queryByText("Anciennement")).toBeNull();
  });

  it("ne rend PAS la section 'Aussi connu sous' quand aucun alias", () => {
    const game = buildGame({ alternative_names: [] });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.queryByText("Aussi connu sous")).toBeNull();
  });

  it("ne rend PAS la section 'Aussi connu sous' quand alternative_names est absent (legacy API)", () => {
    const game = buildGame({});
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.queryByText("Aussi connu sous")).toBeNull();
  });

  it("affiche correctement un alias japonais (kanji) entre guillemets", () => {
    const game = buildGame({
      alternative_names: [
        {
          name: "ゼルダの伝説 ティアーズ オブ ザ キングダム",
          kind: "ORIGINAL",
          language: "ja",
          comment: "Titre japonais original",
        },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("« ゼルダの伝説 ティアーズ オブ ザ キングダム »")).toBeTruthy();
    expect(screen.getByText(/nom original.*ja/i)).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// TabPlaylists
// ---------------------------------------------------------------------------

describe("TabPlaylists (mobile)", () => {
  beforeEach(() => {
    mockUsePlaylistsByGame.mockReset();
    mockUsePlaylistsByGame.mockReturnValue({ data: { results: [] }, isLoading: false });
  });

  it("affiche un empty state quand aucune playlist", async () => {
    render(<TabPlaylists gameId={1} />, { wrapper });
    await waitFor(() => {
      expect(screen.getByText("Pas encore de playlists")).toBeTruthy();
    });
  });

  it("affiche un skeleton (pas l'empty state) pendant le loading", () => {
    mockUsePlaylistsByGame.mockReturnValue({ data: undefined, isLoading: true });
    render(<TabPlaylists gameId={1} />, { wrapper });
    // L'empty state ne doit pas apparaître tant que la query charge.
    expect(screen.queryByText("Pas encore de playlists")).toBeNull();
  });

  it("rend PlaylistsSection quand des playlists sont disponibles", async () => {
    mockUsePlaylistsByGame.mockReturnValue({
      data: {
        results: [
          {
            id: 42,
            name: "Best of run",
            creator: { id: 1, name: "Alice", slug: "alice", avatar_url: null },
            created_at: "2024-01-01T00:00:00Z",
            videos: [],
          },
        ],
      },
      isLoading: false,
    });
    render(<TabPlaylists gameId={1} />, { wrapper });
    await waitFor(() => {
      // PlaylistsSection rend le header "Let's play" + le tri.
      expect(screen.getByText("Let's play")).toBeTruthy();
    });
    expect(screen.queryByText("Pas encore de playlists")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// TabVersions
// ---------------------------------------------------------------------------

describe("TabVersions (mobile)", () => {
  it("affiche 'Aucune version référencée' quand releases vide", () => {
    render(<TabVersions game={buildGame()} />, { wrapper });
    expect(screen.getByText(/Aucune version référencée/i)).toBeTruthy();
  });

  it("groupe les releases par plateforme", () => {
    const game = buildGame({
      releases: [
        {
          id: 1,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5" },
        },
        {
          id: 2,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 2, name: "Xbox Series X", abbreviation: "XSX" },
        },
      ],
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByText("PlayStation 5")).toBeTruthy();
    expect(screen.getByText("Xbox Series X")).toBeTruthy();
  });

  it("rend la classification détaillée quand age_ratings fourni", () => {
    const game = buildGame({
      age_ratings: [
        {
          age_rating: { id: 1, organization: "PEGI", code: "18", label: "PEGI 18", image: null },
          descriptors: [{ id: 1, label: "Violence" }],
        },
      ],
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByText("Classification détaillée")).toBeTruthy();
    expect(screen.getByText("PEGI 18")).toBeTruthy();
    expect(screen.getByText("Violence")).toBeTruthy();
  });
});
