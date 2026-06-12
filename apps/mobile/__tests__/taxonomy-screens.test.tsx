/**
 * Tests des écrans taxonomies mobile — TaxonomyIndexScreen (liste A-Z) et
 * TaxonomyHubScreen (hero + grille). Ces deux composants couvrent
 * indirectement les ~10 routes taxonomies (genres/franchises/tags/studios/
 * platforms/age-ratings) qui ne sont que de minces adaptateurs.
 *
 * États couverts : loading / error / vide / contenu (+ navigation au tap),
 * mode riche des index (recherche client-side, stats hero, section Top,
 * rows custom) et état d'erreur dédié du fetch jeux (gamesError + retry).
 */

import { fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react-native";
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

// useColors : clés consommées par SearchBar (mode recherche de l'index) et
// Button (Réessayer de l'état gamesError du hub).
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({
    text: "#fff",
    textMuted: "#666",
    textDim: "#444",
  }),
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

  it("sans config search → pas de champ de recherche (genres/tags, parité web)", () => {
    render(
      <TaxonomyIndexScreen
        taxonomyKind="genres"
        items={[{ id: 1, name: "RPG", slug: "rpg" }]}
        isLoading={false}
        isError={false}
      />,
    );
    expect(screen.queryByTestId("search-input")).toBeNull();
  });

  describe("mode riche (studios/franchises)", () => {
    const search = {
      placeholder: "Rechercher un studio…",
      matcher: (item: { name: string; slug: string }, q: string) =>
        item.name.toLowerCase().includes(q),
    };

    const studios = [
      { id: 1, name: "Nintendo", slug: "nintendo", games_count: 12 },
      { id: 2, name: "Capcom", slug: "capcom", games_count: 7 },
    ];

    // > TOP_COUNT×1.5 (18) entrées pour franchir le seuil showTopSection.
    const manyStudios = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      name: `Studio ${String(i + 1).padStart(2, "0")}`,
      slug: `studio-${i + 1}`,
      games_count: i + 1,
    }));

    it("recherche : filtre les rows + compteur de résultats", async () => {
      render(
        <TaxonomyIndexScreen
          taxonomyKind="studios"
          items={studios}
          isLoading={false}
          isError={false}
          search={search}
        />,
      );
      expect(screen.getByText("Nintendo")).toBeTruthy();
      expect(screen.getByText("Capcom")).toBeTruthy();

      fireEvent.changeText(screen.getByTestId("search-input"), "nin");
      // useDeferredValue : le filtre suit la frappe sur un render différé.
      await waitFor(() => expect(screen.queryByText("Capcom")).toBeNull());
      expect(screen.getByText("Nintendo")).toBeTruthy();
      expect(screen.getByText("1 résultat")).toBeTruthy();
    });

    it("recherche sans match → 'Aucun résultat'", async () => {
      render(
        <TaxonomyIndexScreen
          taxonomyKind="studios"
          items={studios}
          isLoading={false}
          isError={false}
          search={search}
        />,
      );
      fireEvent.changeText(screen.getByTestId("search-input"), "zzz");
      await waitFor(() => expect(screen.getByText("Aucun résultat")).toBeTruthy());
      expect(screen.getByText("Pas de match pour « zzz ».")).toBeTruthy();
    });

    it("stats hero rendues à la place du compteur d'entrées", () => {
      render(
        <TaxonomyIndexScreen
          taxonomyKind="studios"
          items={studios}
          isLoading={false}
          isError={false}
          heroStats={[
            { value: 2, label: "Studios" },
            { value: 19, label: "Jeux référencés" },
          ]}
        />,
      );
      expect(screen.getByText("19")).toBeTruthy();
      expect(screen.getByText("Jeux référencés")).toBeTruthy();
      expect(screen.queryByText(/entrée/)).toBeNull();
    });

    it("section Top : visible hors recherche, masquée pendant, tap → hub", async () => {
      render(
        <TaxonomyIndexScreen
          taxonomyKind="studios"
          items={manyStudios}
          isLoading={false}
          isError={false}
          search={search}
          topTitle="Top studios"
        />,
      );
      expect(screen.getByText("Top studios")).toBeTruthy();
      // Top trié par games_count desc → Studio 20 en tête.
      fireEvent.press(screen.getByLabelText("Ouvrir Studio 20"));
      expect(mockPush).toHaveBeenCalledWith("/studios/studio-20");

      fireEvent.changeText(screen.getByTestId("search-input"), "studio 0");
      await waitFor(() => expect(screen.queryByText("Top studios")).toBeNull());
    });

    it("section Top masquée sous le seuil (liste courte)", () => {
      render(
        <TaxonomyIndexScreen
          taxonomyKind="studios"
          items={studios}
          isLoading={false}
          isError={false}
          topTitle="Top studios"
        />,
      );
      expect(screen.queryByText("Top studios")).toBeNull();
    });

    it("renderRowContent : rows custom à la place du nom simple", () => {
      render(
        <TaxonomyIndexScreen
          taxonomyKind="studios"
          items={studios}
          isLoading={false}
          isError={false}
          renderRowContent={() => null}
        />,
      );
      // Le contenu par défaut (nom seul) n'est plus rendu dans les rows.
      expect(screen.queryByText("Nintendo")).toBeNull();
    });
  });
});

describe("TaxonomyHubScreen", () => {
  const game = (id: number, name: string, slug: string, extra?: Record<string, unknown>) =>
    ({ id, name, slug, assets: [], ...extra }) as never;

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

  it("cards : année + chip catégorie passées au GameCardGrid", () => {
    render(
      <TaxonomyHubScreen
        taxonomyKind="genres"
        name="RPG"
        gamesCount={1}
        games={[game(1, "Hades", "hades", { first_release_year: 2018, category: "REMAKE" })]}
        isLoading={false}
        isError={false}
      />,
    );
    expect(screen.getByText("2018")).toBeTruthy(); // strip année du poster
    expect(screen.getByText("Remake")).toBeTruthy(); // CATEGORY_LABELS chip
  });

  it("gamesError → erreur dédiée au fetch jeux + Réessayer relance", () => {
    const onRetryGames = jest.fn();
    render(
      <TaxonomyHubScreen
        taxonomyKind="genres"
        name="RPG"
        gamesCount={3}
        games={[]}
        isLoading={false}
        isError={false}
        gamesError
        onRetryGames={onRetryGames}
      />,
    );
    // Le hero reste rendu (l'entité a chargé) ; l'erreur ne concerne que les jeux.
    expect(screen.getByText("RPG")).toBeTruthy();
    expect(screen.getByText("Erreur de chargement")).toBeTruthy();
    // Pas de "aucun jeu" trompeur quand la requête a planté.
    expect(screen.queryByText("Aucun jeu pour le moment")).toBeNull();

    fireEvent.press(screen.getByText("Réessayer"));
    expect(onRetryGames).toHaveBeenCalledTimes(1);
  });
});
