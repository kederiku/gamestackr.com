import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TabAbout } from "@/components/game-detail/TabAbout";
import { TabGames } from "@/components/game-detail/TabGames";
import { TabPlaylists } from "@/components/game-detail/TabPlaylists";
import { TabVersions } from "@/components/game-detail/TabVersions";
import { useDisplayPrefsStore } from "@/prefs/store";
import { mockRouter, SAFE_AREA_METRICS } from "./test-utils";

// GameCardGrid : stub léger qui rend le nom + la catégorie reçue.
// TabGames l'utilise dans une grille, on veut vérifier la présence, le
// comptage des cartes rendues et la transmission de `category` (parité web).
jest.mock("@/components/GameCardGrid", () => {
  const { Text } = require("react-native");
  return {
    GameCardGrid: ({ name, category }: { name: string; category?: string | null }) => (
      <Text testID="game-card">{category ? `${name} [${category}]` : name}</Text>
    ),
  };
});

// expo-router : le mock global de jest.setup.ts suffit (useRouter().push n'est
// pas asserté ici, les chips/Link passent simplement par useRouter).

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
    // PlaylistAccordion → useWatchedVideos : sessions distantes désactivées
    // (anonyme par défaut dans les tests).
    useWatchSessionsByPlaylist: jest.fn(() => ({ data: undefined, isLoading: false })),
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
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

  // ---------------- Date de sortie complète (parité GameMetaSidebar web) ----

  it("affiche 'Première sortie' avec la date la plus ancienne en toutes lettres", () => {
    const game = buildGame({
      releases: [
        { id: 1, release_date: "2021-05-14", platform: { id: 1, name: "PC", slug: "pc" } },
        { id: 2, release_date: "2020-12-10", platform: { id: 2, name: "PS4", slug: "ps4" } },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("Première sortie")).toBeTruthy();
    expect(screen.getByText("10 décembre 2020")).toBeTruthy();
  });

  it("omet la section 'Première sortie' quand aucune release n'a de date", () => {
    const game = buildGame({
      releases: [{ id: 1, release_date: null, platform: { id: 1, name: "PC", slug: "pc" } }],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.queryByText("Première sortie")).toBeNull();
  });

  // ---------------- Plateformes navigables (parité GameMetaSidebar web) -----

  it("dédoublonne les plateformes des releases et navigue vers /platforms/[slug]", () => {
    const ps5 = { id: 1, name: "PlayStation 5", abbreviation: "PS5", slug: "playstation-5" };
    const game = buildGame({
      releases: [
        { id: 1, release_date: "2020-12-10", platform: ps5 },
        { id: 2, release_date: "2021-06-01", platform: ps5 },
        {
          id: 3,
          release_date: "2020-12-10",
          platform: { id: 2, name: "Xbox Series X", abbreviation: "XSX", slug: "xbox-series-x" },
        },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("Plateformes")).toBeTruthy();
    // Dédup : la PS5 apparaît une seule fois malgré 2 releases.
    expect(screen.getAllByText("PS5")).toHaveLength(1);
    fireEvent.press(screen.getByText("PS5"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/platforms/[slug]",
      params: { slug: "playstation-5" },
    });
  });

  // ---------------- Liens externes (parité GameMetaSidebar web) -------------

  it("rend la section 'Liens' avec les libellés EXTERNAL_LINK_LABELS et ouvre l'URL au tap", () => {
    const openURLSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    const game = buildGame({
      external_links: [
        { id: 1, kind: "STEAM", url: "https://store.steampowered.com/app/123" },
        { id: 2, kind: "WIKIPEDIA", url: "https://fr.wikipedia.org/wiki/Test_Game" },
      ],
    });
    render(<TabAbout game={game} />, { wrapper });
    expect(screen.getByText("Liens")).toBeTruthy();
    expect(screen.getByText("Steam")).toBeTruthy();
    expect(screen.getByText("Wikipédia")).toBeTruthy();
    fireEvent.press(screen.getByText("Steam"));
    expect(openURLSpy).toHaveBeenCalledWith("https://store.steampowered.com/app/123");
    openURLSpy.mockRestore();
  });

  it("ne rend PAS la section 'Liens' sans external_links", () => {
    render(<TabAbout game={buildGame({ external_links: [] })} />, { wrapper });
    expect(screen.queryByText("Liens")).toBeNull();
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

// Helper : release minimale rattachée à une plateforme.
// biome-ignore lint/suspicious/noExplicitAny: helper de fixture
function makeRelease(overrides: Record<string, unknown> = {}): any {
  return {
    id: 1,
    edition: "",
    release_date: "2020-12-10",
    is_worldwide: true,
    countries: [],
    status: "RELEASED",
    covers: [],
    platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5" },
    ...overrides,
  };
}

describe("TabVersions (mobile)", () => {
  beforeEach(() => {
    // Densité par défaut entre chaque test (le store Zustand est module-level).
    useDisplayPrefsStore.setState({ releasesDensity: "comfortable" });
  });

  it("affiche un EmptyState 'Aucune version référencée' quand releases vide", () => {
    render(<TabVersions game={buildGame()} />, { wrapper });
    expect(screen.getByText("Aucune version référencée")).toBeTruthy();
    expect(screen.getByText(/apparaîtront ici/i)).toBeTruthy();
  });

  it("groupe les releases par plateforme", () => {
    const game = buildGame({
      releases: [
        makeRelease({ id: 1 }),
        makeRelease({
          id: 2,
          platform: { id: 2, name: "Xbox Series X", abbreviation: "XSX" },
        }),
      ],
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByText("PlayStation 5")).toBeTruthy();
    expect(screen.getByText("Xbox Series X")).toBeTruthy();
  });

  // ---------------- Header de groupe (format web) ----------------------------

  it("affiche « · N éditions · min → max » dans le header de groupe", () => {
    const game = buildGame({
      releases: [
        makeRelease({ id: 1, release_date: "1998-11-21" }),
        makeRelease({ id: 2, release_date: "2015-03-04" }),
      ],
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByText(/2 éditions · 1998 → 2015/)).toBeTruthy();
  });

  it("affiche l'année seule quand min === max, et le singulier « édition »", () => {
    const game = buildGame({ releases: [makeRelease({ id: 1, release_date: "2020-12-10" })] });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByText(/1 édition · 2020/)).toBeTruthy();
    expect(screen.queryByText(/→/)).toBeNull();
  });

  it("omet la plage d'années quand aucune release n'a de date", () => {
    const game = buildGame({
      releases: [makeRelease({ id: 1, release_date: null })],
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByText(/1 édition$/)).toBeTruthy();
  });

  // ---------------- Toggle densité (parité SectionVersions web) --------------

  it("masque le toggle densité sous 5 releases", () => {
    const game = buildGame({
      releases: [makeRelease({ id: 1 }), makeRelease({ id: 2 })],
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.queryByLabelText("Affichage compact")).toBeNull();
    expect(screen.queryByLabelText("Affichage détaillé")).toBeNull();
  });

  it("affiche le toggle densité à partir de 5 releases et persiste le choix dans le store", () => {
    const game = buildGame({
      releases: [1, 2, 3, 4, 5].map((id) => makeRelease({ id })),
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByLabelText("Affichage détaillé")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Affichage compact"));
    expect(useDisplayPrefsStore.getState().releasesDensity).toBe("compact");
  });

  it("mode compact : l'EAN des ReleaseCard est masqué (visible en détaillé)", () => {
    const game = buildGame({
      releases: [makeRelease({ id: 1, barcode: "0045496590420" })],
    });
    render(<TabVersions game={game} />, { wrapper });
    expect(screen.getByText(/EAN 0045496590420/)).toBeTruthy();

    act(() => {
      useDisplayPrefsStore.setState({ releasesDensity: "compact" });
    });
    expect(screen.queryByText(/EAN/)).toBeNull();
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

// ---------------------------------------------------------------------------
// TabGames
// ---------------------------------------------------------------------------
//
// Onglet "Jeux inclus" — logique de pagination par paliers de 24 (INITIAL_VISIBLE).
// GameCardGrid est stubbé pour isoler la logique de TabGames.
// ---------------------------------------------------------------------------

// Helper : génère N jeux inclus factices.
// biome-ignore lint/suspicious/noExplicitAny: helper de fixture
function makeIncludedGames(count: number): any[] {
  return Array.from({ length: count }, (_, i) => ({
    id: 100 + i,
    slug: `game-${i}`,
    name: `Jeu inclus ${i + 1}`,
    category: "MAIN_GAME",
    assets: [],
  }));
}

describe("TabGames (mobile)", () => {
  // (1) included_games vide/undefined → rend null (aucun contenu)
  it("rend null quand included_games est vide", () => {
    render(<TabGames game={buildGame({ included_games: [] })} />, { wrapper });
    // Aucune carte et aucun texte intro
    expect(screen.queryByTestId("game-card")).toBeNull();
    expect(screen.queryByText(/compilation/i)).toBeNull();
  });

  it("rend null quand included_games est undefined", () => {
    render(<TabGames game={buildGame({ included_games: undefined })} />, { wrapper });
    expect(screen.queryByTestId("game-card")).toBeNull();
  });

  // (2) ≤ 24 jeux → tous rendus, pas de bouton "Voir de plus"
  it("rend tous les jeux quand leur nombre ≤ 24 (pas de bouton 'Voir de plus')", () => {
    const game = buildGame({ included_games: makeIncludedGames(10) });
    render(<TabGames game={game} />, { wrapper });
    expect(screen.getAllByTestId("game-card")).toHaveLength(10);
    expect(screen.queryByText(/de plus/i)).toBeNull();
  });

  // (3) > 24 jeux → 24 rendus + bouton "Voir N de plus"
  it("affiche 24 jeux + bouton 'Voir 6 de plus' quand il y en a 30", () => {
    const game = buildGame({ included_games: makeIncludedGames(30) });
    render(<TabGames game={game} />, { wrapper });
    expect(screen.getAllByTestId("game-card")).toHaveLength(24);
    // remaining=6 ≤ INITIAL_VISIBLE → "Voir 6 de plus"
    expect(screen.getByText("Voir 6 de plus")).toBeTruthy();
  });

  it("révèle les 6 suivants au tap sur 'Voir 6 de plus'", () => {
    const game = buildGame({ included_games: makeIncludedGames(30) });
    render(<TabGames game={game} />, { wrapper });
    fireEvent.press(screen.getByText("Voir 6 de plus"));
    // Tous les 30 jeux sont maintenant visibles
    expect(screen.getAllByTestId("game-card")).toHaveLength(30);
    // Bouton disparu
    expect(screen.queryByText(/de plus/i)).toBeNull();
  });

  // (4) > 48 jeux → premier palier révèle 24, bouton "Voir 24 de plus" ensuite
  it("affiche 24 jeux + bouton 'Voir 24 de plus' quand il y en a 60", () => {
    const game = buildGame({ included_games: makeIncludedGames(60) });
    render(<TabGames game={game} />, { wrapper });
    expect(screen.getAllByTestId("game-card")).toHaveLength(24);
    // remaining=36 > INITIAL_VISIBLE=24 → Math.min(36,24)=24
    expect(screen.getByText("Voir 24 de plus")).toBeTruthy();
  });

  it("révèle 24 jeux supplémentaires au second palier (60 jeux total)", () => {
    const game = buildGame({ included_games: makeIncludedGames(60) });
    render(<TabGames game={game} />, { wrapper });
    fireEvent.press(screen.getByText("Voir 24 de plus"));
    expect(screen.getAllByTestId("game-card")).toHaveLength(48);
    // remaining=12 ≤ 24 → "Voir 12 de plus"
    expect(screen.getByText("Voir 12 de plus")).toBeTruthy();
  });

  // (5) Phrase d'intro — pluriel/singulier
  it("affiche le singulier 'jeu accessible' pour une compilation à 1 jeu", () => {
    const game = buildGame({ included_games: makeIncludedGames(1) });
    render(<TabGames game={game} />, { wrapper });
    expect(screen.getByText(/1 jeu accessible individuellement/i)).toBeTruthy();
  });

  it("affiche le pluriel 'jeux accessibles' pour une compilation à plusieurs jeux", () => {
    const game = buildGame({ included_games: makeIncludedGames(3) });
    render(<TabGames game={game} />, { wrapper });
    expect(screen.getByText(/3 jeux accessibles individuellement/i)).toBeTruthy();
  });

  // (6) hasSlug : un jeu sans slug est filtré (parité SectionGames web) et
  // la phrase d'intro compte ce qui est réellement rendu.
  it("filtre les jeux sans slug et compte la phrase d'intro après filtre", () => {
    const included = [
      ...makeIncludedGames(2),
      { id: 200, slug: null, name: "Jeu sans slug", assets: [] },
    ];
    const game = buildGame({ included_games: included });
    render(<TabGames game={game} />, { wrapper });
    // Le jeu sans slug ne produit pas de lien cassé : il n'est pas rendu.
    expect(screen.queryByText(/Jeu sans slug/)).toBeNull();
    expect(screen.getAllByTestId("game-card")).toHaveLength(2);
    // Le comptage exclut le jeu filtré (2, pas 3).
    expect(screen.getByText(/2 jeux accessibles individuellement/i)).toBeTruthy();
  });

  it("rend null quand tous les jeux inclus sont sans slug", () => {
    const included = [{ id: 200, slug: null, name: "Jeu sans slug", assets: [] }];
    render(<TabGames game={buildGame({ included_games: included })} />, { wrapper });
    expect(screen.queryByTestId("game-card")).toBeNull();
    expect(screen.queryByText(/compilation/i)).toBeNull();
  });

  // (7) category transmis aux cards (chip Extension/Remake… — parité web)
  it("transmet category aux GameCardGrid", () => {
    const included = [
      { id: 300, slug: "remake-1", name: "Un Remake", category: "REMAKE", assets: [] },
    ];
    render(<TabGames game={buildGame({ included_games: included })} />, { wrapper });
    expect(screen.getByText("Un Remake [REMAKE]")).toBeTruthy();
  });
});
