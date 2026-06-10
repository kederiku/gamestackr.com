/** Tests pour le sous-titre "aka <nom original>" du GameHero mobile.
 *
 * On stub agressivement les dépendances (expo-router, expo-linear-gradient,
 * GameImage, useColors) — ce composant a beaucoup de surface UI hors-scope du
 * test : on cible uniquement la logique du sous-titre + le H1 du jeu. */

import { render, screen } from "@testing-library/react-native";

// ⚠️ Jest hoist `jest.mock()` au top du fichier AVANT les imports.
// → on ne peut pas référencer un import ESM (`import { View } from ...`) dans
// le factory du mock. On utilise `require()` à l'intérieur du factory pour
// résoudre le module au moment de l'appel (lazy).

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

// LinearGradient → on rend juste les enfants (pas de View Wrap nécessaire,
// le composant attend juste un ReactNode).
jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: React.ReactNode }) => children ?? null,
}));

// useColors retourne juste les clés utilisées par GameHero (bg, accentFrom).
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ bg: "#0a0a0a", accentFrom: "#7c3aed" }),
}));

// GameImage : composant lourd avec assets/variantes — stub vide.
jest.mock("@/components/GameImage", () => ({
  GameImage: () => null,
}));

// MetaBadges : age ratings — stub vide.
jest.mock("@/components/game-detail/MetaBadges", () => ({
  MetaBadges: () => null,
}));

// FavoriteButton : branche useFavorites (React Query + auth + toast) — hors
// scope des tests de sous-titre. Couvert par favoris-button.test.tsx.
jest.mock("@/components/FavoriteButton", () => ({
  FavoriteButton: () => null,
}));

// requireSlug renvoie le slug s'il existe, throw sinon. En tests, game.slug
// est toujours défini.
jest.mock("@gamestackr/api-client", () => ({
  requireSlug: (g: { slug?: string }) => g.slug ?? "test-slug",
}));

// Import APRÈS les mocks (sinon les imports résolus utilisent les vraies impls).
import { GameHero } from "@/components/game-detail/GameHero";

// biome-ignore lint/suspicious/noExplicitAny: helper de fixture
const buildGame = (overrides: Record<string, unknown> = {}): any => ({
  id: 1,
  slug: "test-game",
  name: "Test Game",
  description: undefined,
  category: "MAIN_GAME",
  first_release_year: undefined,
  parent_game: null,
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

describe("GameHero (mobile)", () => {
  it("affiche le titre du jeu en H1", () => {
    render(<GameHero game={buildGame({ name: "Cyberpunk 2077" })} />);
    expect(screen.getByText("Cyberpunk 2077")).toBeTruthy();
  });

  // ---------------- Sous-titre "aka <nom original>" ----------------

  it("affiche 'aka <original>' quand un alias kind=ORIGINAL différent existe", () => {
    const game = buildGame({
      name: "Le Vaillant Petit Page",
      alternative_names: [
        {
          name: "The Plucky Squire",
          kind: "ORIGINAL",
          language: "en",
          comment: "Titre original anglais",
        },
      ],
    });
    render(<GameHero game={game} />);
    // H1 reste le name principal
    expect(screen.getByText("Le Vaillant Petit Page")).toBeTruthy();
    // Sous-titre rendu
    expect(screen.getByText("The Plucky Squire")).toBeTruthy();
    // Le mot "aka" présent
    expect(screen.getByText(/aka/i)).toBeTruthy();
  });

  it("ne rend PAS le sous-titre si aucun alias ORIGINAL", () => {
    const game = buildGame({
      name: "Hades",
      alternative_names: [{ name: "HZ", kind: "ALIAS", language: "", comment: "" }],
    });
    render(<GameHero game={game} />);
    expect(screen.queryByText(/aka/i)).toBeNull();
  });

  it("ne rend PAS le sous-titre si l'ORIGINAL est identique au name principal", () => {
    const game = buildGame({
      name: "Hades",
      alternative_names: [{ name: "Hades", kind: "ORIGINAL", language: "en", comment: "" }],
    });
    render(<GameHero game={game} />);
    expect(screen.queryByText(/aka/i)).toBeNull();
  });

  it("ne rend PAS le sous-titre quand alternative_names est absent (legacy API)", () => {
    // Régression : le payload pré-déploiement n'a pas alternative_names → le
    // composant ne doit pas crasher ni afficher le sous-titre.
    render(<GameHero game={buildGame({ name: "Cyberpunk 2077" })} />);
    expect(screen.queryByText(/aka/i)).toBeNull();
  });
});
