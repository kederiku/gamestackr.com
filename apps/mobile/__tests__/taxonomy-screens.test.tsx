/**
 * Tests des écrans taxonomies mobile — TaxonomyIndexScreen (liste A-Z) et
 * TaxonomyHubScreen (hero + grille). Ces deux composants couvrent
 * indirectement les ~10 routes taxonomies (genres/franchises/tags/studios/
 * platforms/age-ratings) qui ne sont que de minces adaptateurs.
 *
 * États couverts : loading / error / vide / contenu (+ navigation au tap).
 */

import { fireEvent, render as rtlRender, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { TaxonomyHubScreen } from "@/components/TaxonomyHubScreen";
import { TaxonomyIndexScreen } from "@/components/TaxonomyIndexScreen";
import { SAFE_AREA_METRICS } from "./test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: () => undefined,
}));

// TaxonomyHubScreen rend de vraies GameCardGrid → GameCard, qui appelle
// api.usePrefetchGame() au rendu. Stub pour éviter un QueryClientProvider.
jest.mock("@/api/queries", () => ({
  api: { usePrefetchGame: () => jest.fn() },
}));

// ScreenHeader (rendu par les deux écrans) utilise useSafeAreaInsets → besoin
// d'un SafeAreaProvider avec une frame initiale (SAFE_AREA_METRICS partagé).
function render(ui: ReactElement) {
  return rtlRender(<SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{ui}</SafeAreaProvider>);
}

describe("TaxonomyIndexScreen", () => {
  beforeEach(() => mockPush.mockClear());

  it("loading → spinner, pas d'entrées", () => {
    render(
      <TaxonomyIndexScreen taxonomyKind="genres" items={undefined} isLoading isError={false} />,
    );
    expect(screen.queryByText(/entrée/)).toBeNull();
  });

  it("erreur → message d'erreur", () => {
    render(
      <TaxonomyIndexScreen taxonomyKind="genres" items={undefined} isLoading={false} isError />,
    );
    expect(screen.getByText("Erreur de chargement")).toBeTruthy();
  });

  it("liste vide → 'Aucune entrée'", () => {
    render(
      <TaxonomyIndexScreen taxonomyKind="genres" items={[]} isLoading={false} isError={false} />,
    );
    expect(screen.getByText("Aucune entrée")).toBeTruthy();
  });

  it("entrées triées + compteur, tap → navigation vers le hub", () => {
    render(
      <TaxonomyIndexScreen
        taxonomyKind="genres"
        items={[
          { id: 1, name: "RPG", slug: "rpg" },
          { id: 2, name: "Action", slug: "action" },
        ]}
        isLoading={false}
        isError={false}
      />,
    );
    expect(screen.getByText("2 entrées")).toBeTruthy();
    // Tri alpha FR → "Action" avant "RPG", mais les deux sont rendus.
    expect(screen.getByText("Action")).toBeTruthy();
    fireEvent.press(screen.getByText("RPG"));
    expect(mockPush).toHaveBeenCalledWith("/genres/rpg");
  });
});

describe("TaxonomyHubScreen", () => {
  const game = (id: number, name: string, slug: string) =>
    ({ id, name, slug, assets: [] }) as never;

  it("loading → spinner", () => {
    render(
      <TaxonomyHubScreen
        taxonomyKind="genres"
        name={undefined}
        games={[]}
        isLoading
        isError={false}
      />,
    );
    expect(screen.queryByText("Page introuvable")).toBeNull();
  });

  it("erreur ou nom absent → 'Page introuvable'", () => {
    render(
      <TaxonomyHubScreen
        taxonomyKind="genres"
        name={undefined}
        games={[]}
        isLoading={false}
        isError
      />,
    );
    expect(screen.getByText("Page introuvable")).toBeTruthy();
  });

  it("nom présent sans jeu → hero + 'Aucun jeu pour le moment'", () => {
    render(
      <TaxonomyHubScreen
        taxonomyKind="genres"
        name="RPG"
        gamesCount={0}
        games={[]}
        isLoading={false}
        isError={false}
      />,
    );
    expect(screen.getByText("RPG")).toBeTruthy();
    expect(screen.getByText("Aucun jeu pour le moment")).toBeTruthy();
  });

  it("nom + jeux → hero (kind label + nom + compteur), branche grille", () => {
    render(
      <TaxonomyHubScreen
        taxonomyKind="genres"
        name="RPG"
        gamesCount={2}
        games={[game(1, "Hades", "hades"), game(2, "Celeste", "celeste")]}
        isLoading={false}
        isError={false}
      />,
    );
    expect(screen.getByText("Genre")).toBeTruthy(); // kind label
    expect(screen.getByText("RPG")).toBeTruthy();
    expect(screen.getByText("2 jeux")).toBeTruthy();
    // Branche grille → pas d'empty state.
    expect(screen.queryByText("Aucun jeu pour le moment")).toBeNull();
  });
});
