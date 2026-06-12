/**
 * Tests du hero de la home (src/components/home/HomeHero.tsx) — adaptation
 * mobile de apps/web/src/components/home/HomeHero.tsx :
 *  (1) skeleton anti-CLS pendant le premier chargement
 *  (2) collapse complet (null) sans jeu utilisable (vide ou sans slug)
 *  (3) métadonnées de la slide courante (eyebrow, ligne méta, description)
 *  (4) dégradation propre tant que le GameDetail n'est pas chargé
 *  (5) CTA « Découvrir » → navigation fiche jeu
 *  (6) snapshot FavoriteEntry passé au FavoriteButton (contrat lot B)
 *  (7) dots de pagination (cap MAX_HERO_SLIDES, état sélectionné, tap → jump)
 *
 * Auto-advance non testé ici (reduce-motion stubbé à true pour des rendus
 * déterministes) — couvert par home-hero-carousel.test.ts.
 */

import { fireEvent, screen } from "@testing-library/react-native";
import { mockRouter, renderWithProviders } from "./test-utils";

// ─── Stubs ────────────────────────────────────────────────────────────────────

// reduce-motion à true : pas d'auto-advance (timers) pendant les tests de rendu.
jest.mock("@/lib/useReduceMotionEnabled", () => ({
  useReduceMotionEnabled: () => true,
}));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ bg: "#0a0a0a", text: "#f5f5f5", textMuted: "#a3a3a3", accentTo: "#a855f7" }),
}));

// LinearGradient (gradients de la slide + GradientButton) → passthrough enfants.
jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: React.ReactNode }) => children ?? null,
}));

jest.mock("@/components/Skeleton", () => {
  const { View } = require("react-native");
  return { Skeleton: () => <View testID="skeleton" /> };
});

// FavoriteButton : branche useFavorites (React Query + auth) — hors scope. On
// capture l'entry pour vérifier le contrat de snapshot (lot B).
let mockCapturedFavoriteEntries: unknown[] = [];
jest.mock("@/components/FavoriteButton", () => {
  const { View } = require("react-native");
  return {
    FavoriteButton: ({ entry }: { entry: unknown }) => {
      mockCapturedFavoriteEntries.push(entry);
      return <View testID="favorite-button" />;
    },
  };
});

// ─── Mock API queries ─────────────────────────────────────────────────────────

let mockGamesResult: Record<string, unknown> = { data: undefined, isLoading: false };
let mockDetailBySlug: Record<string, unknown> = {};
let mockCapturedDetailSlugs: (string | undefined)[] = [];

jest.mock("@/api/queries", () => ({
  api: {
    useGamesInfinite: () => mockGamesResult,
    useGame: (slug: string | undefined) => {
      mockCapturedDetailSlugs.push(slug);
      return { data: slug ? mockDetailBySlug[slug] : undefined };
    },
  },
}));

// Import APRÈS les mocks.
import { HomeHero } from "@/components/home/HomeHero";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

// biome-ignore lint/suspicious/noExplicitAny: fixture Game (liste) minimale
const makeGame = (id: number, overrides: Record<string, unknown> = {}): any => ({
  id,
  name: `Jeu ${id}`,
  slug: `jeu-${id}`,
  category: "MAIN_GAME",
  status: "RELEASED",
  first_release_year: 2018,
  genres: [],
  assets: [],
  platforms: [],
  primary_age_rating: null,
  created_at: "",
  updated_at: "",
  ...overrides,
});

// biome-ignore lint/suspicious/noExplicitAny: fixture GameDetail partielle
const RICH_DETAIL: any = {
  companies: [
    { role: "PUBLISHER", company: { name: "Big Publisher" } },
    { role: "DEVELOPER", company: { name: "Nintendo EPD" } },
  ],
  age_ratings: [{ age_rating: { code: "12", organization: { code: "PEGI" } } }],
  total_playlists_duration_seconds: 7200,
  franchises: [{ id: 9, name: "Zelda", slug: "zelda" }],
  description: "Une grande aventure en monde ouvert.",
};

// biome-ignore lint/suspicious/noExplicitAny: helper de fixture
const loaded = (games: any[]) => ({
  data: { pages: [{ results: games }] },
  isLoading: false,
});

describe("HomeHero", () => {
  beforeEach(() => {
    mockGamesResult = { data: undefined, isLoading: false };
    mockDetailBySlug = {};
    mockCapturedDetailSlugs = [];
    mockCapturedFavoriteEntries = [];
  });

  // ── (1) Skeleton pendant le premier chargement ────────────────────────────

  it("affiche le skeleton pendant le chargement initial (pas de slide)", () => {
    mockGamesResult = { data: undefined, isLoading: true };
    renderWithProviders(<HomeHero />);
    expect(screen.getAllByTestId("skeleton").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("Découvrir")).toBeNull();
  });

  // ── (2) Collapse complet sans slide utilisable ────────────────────────────

  it("ne rend rien quand la liste est vide", () => {
    mockGamesResult = loaded([]);
    renderWithProviders(<HomeHero />);
    expect(screen.queryByLabelText("Jeux à découvrir")).toBeNull();
    expect(screen.queryAllByTestId("skeleton")).toHaveLength(0);
  });

  it("ne rend rien quand aucun jeu n'a de slug (CTA impossible)", () => {
    mockGamesResult = loaded([makeGame(1, { slug: "" }), makeGame(2, { slug: undefined })]);
    renderWithProviders(<HomeHero />);
    expect(screen.queryByLabelText("Jeux à découvrir")).toBeNull();
  });

  // ── (3) Métadonnées de la slide courante ──────────────────────────────────

  it("affiche titre + ligne méta enrichie + description depuis le GameDetail", () => {
    mockGamesResult = loaded([makeGame(1), makeGame(2)]);
    mockDetailBySlug = { "jeu-1": RICH_DETAIL };
    renderWithProviders(<HomeHero />);

    expect(screen.getByText("Jeu 1")).toBeTruthy();
    // Ligne méta : year · studio · durée Let's Play · age rating (7200s → 2h).
    expect(screen.getByText("2018 · Nintendo EPD · 2h de Let's Play · PEGI 12")).toBeTruthy();
    expect(screen.getByText("Une grande aventure en monde ouvert.")).toBeTruthy();
    // Eyebrow : franchise présente (et jeu pas récent) → "Franchise · X".
    expect(screen.getByText("Franchise · Zelda")).toBeTruthy();
    // Le détail est demandé pour la slide courante uniquement.
    expect(mockCapturedDetailSlugs).toContain("jeu-1");
  });

  it("eyebrow « Nouveauté » quand le jeu est sorti cette année", () => {
    const thisYear = new Date().getFullYear();
    mockGamesResult = loaded([makeGame(1, { first_release_year: thisYear })]);
    mockDetailBySlug = { "jeu-1": RICH_DETAIL };
    renderWithProviders(<HomeHero />);
    expect(screen.getByText("À l'affiche · Nouveauté")).toBeTruthy();
  });

  // ── (4) Dégradation sans GameDetail ───────────────────────────────────────

  it("dégrade proprement sans détail : méta = année seule, pas de description", () => {
    mockGamesResult = loaded([makeGame(1)]);
    renderWithProviders(<HomeHero />);

    expect(screen.getByText("Jeu 1")).toBeTruthy();
    expect(screen.getByText("2018")).toBeTruthy();
    expect(screen.queryByText(/Nintendo EPD/)).toBeNull();
    expect(screen.queryByText(/Let's Play/)).toBeNull();
    expect(screen.queryByText("Une grande aventure en monde ouvert.")).toBeNull();
    // Eyebrow fallback (pas récent, pas de franchise ni studio connus).
    expect(screen.getByText("À l'affiche · Tendance")).toBeTruthy();
  });

  // ── (5) CTA « Découvrir » ─────────────────────────────────────────────────

  it("CTA « Découvrir » navigue vers la fiche du jeu de la slide", () => {
    mockGamesResult = loaded([makeGame(1), makeGame(2)]);
    renderWithProviders(<HomeHero />);

    fireEvent.press(screen.getAllByLabelText("Découvrir")[0]);
    expect(mockRouter.push).toHaveBeenCalledWith("/games/jeu-1");
  });

  // ── (6) Snapshot FavoriteEntry (contrat lot B) ────────────────────────────

  it("passe un snapshot FavoriteEntry complet au FavoriteButton", () => {
    mockGamesResult = loaded([makeGame(1)]);
    renderWithProviders(<HomeHero />);

    expect(screen.getAllByTestId("favorite-button").length).toBeGreaterThan(0);
    expect(mockCapturedFavoriteEntries[0]).toEqual(
      expect.objectContaining({
        type: "game",
        targetId: 1,
        addedAt: "",
        serverId: null,
        video: null,
        game: expect.objectContaining({ id: 1, slug: "jeu-1", name: "Jeu 1" }),
      }),
    );
  });

  // ── (7) Dots de pagination ────────────────────────────────────────────────

  it("rend un dot par slide, le premier sélectionné", () => {
    mockGamesResult = loaded([makeGame(1), makeGame(2), makeGame(3)]);
    renderWithProviders(<HomeHero />);

    const dot1 = screen.getByLabelText("Jeu 1 sur 3 : Jeu 1");
    const dot2 = screen.getByLabelText("Jeu 2 sur 3 : Jeu 2");
    expect(dot1.props.accessibilityState.selected).toBe(true);
    expect(dot2.props.accessibilityState.selected).toBe(false);
  });

  it("tap sur un dot → la slide cible devient courante (détail demandé)", () => {
    mockGamesResult = loaded([makeGame(1), makeGame(2), makeGame(3)]);
    renderWithProviders(<HomeHero />);

    // scrollToIndex peut lever une invariant violation en Jest (pas de layout
    // engine) — l'état est posé AVANT le scroll dans goTo, donc l'assertion
    // reste valide même si le scroll throw (cf. onboarding-screen.test.tsx).
    try {
      fireEvent.press(screen.getByLabelText("Jeu 3 sur 3 : Jeu 3"));
    } catch {
      // invariant violation FlatList.scrollToIndex attendue en env Jest.
    }

    expect(screen.getByLabelText("Jeu 3 sur 3 : Jeu 3").props.accessibilityState.selected).toBe(
      true,
    );
    expect(mockCapturedDetailSlugs[mockCapturedDetailSlugs.length - 1]).toBe("jeu-3");
  });

  it("pas de dots avec une seule slide", () => {
    mockGamesResult = loaded([makeGame(1)]);
    renderWithProviders(<HomeHero />);
    expect(screen.queryByLabelText(/^Jeu 1 sur/)).toBeNull();
  });

  it("cap à MAX_HERO_SLIDES : 8 jeux → 6 dots", () => {
    mockGamesResult = loaded([1, 2, 3, 4, 5, 6, 7, 8].map((i) => makeGame(i)));
    renderWithProviders(<HomeHero />);
    expect(screen.getAllByLabelText(/^Jeu \d+ sur 6/)).toHaveLength(6);
  });

  it("les jeux sans slug sont exclus des slides", () => {
    mockGamesResult = loaded([makeGame(1), makeGame(2, { slug: "" }), makeGame(3)]);
    renderWithProviders(<HomeHero />);
    // 3 jeux dont 1 sans slug → 2 slides.
    expect(screen.getAllByLabelText(/^Jeu \d+ sur 2/)).toHaveLength(2);
  });
});
