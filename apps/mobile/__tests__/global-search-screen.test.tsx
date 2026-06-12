/**
 * Tests de l'écran /search — recherche globale multi-entités (parité avec le
 * modal ⌘K web `GlobalSearch` / `GlobalSearchPanel`).
 *
 * Cas couverts :
 * - Avant saisie : recherches récentes + « Vus récemment » (AsyncStorage)
 * - Re-pick d'une recherche récente (tap → re-remplit l'input → fetch)
 * - Suppression unitaire (X) d'une recherche récente
 * - Tap « Vus récemment » → navigation fiche jeu
 * - Résultats groupés par entité (Jeux / Studios / Créateurs / Franchises)
 * - Navigation par entité (4 cibles : games / studios / creators / franchises)
 * - add() d'une recherche au tap sur un résultat et à l'onSubmitEditing
 * - Query < 2 chars → pas de fetch (enabled false)
 * - Aucun résultat → EmptyState sobre
 * - Erreur réseau sur les endpoints → EmptyState explicite
 *
 * `api.useGlobalSearch` est mocké (le fetch vit dans la factory partagée,
 * déjà testée côté packages) ; le debounce (250ms) est piloté en fake timers.
 */

import { useRecentlyViewedStore } from "@/lib/useRecentlyViewed";
import { useRecentSearchesStore } from "@/lib/useRecentSearches";
import { act, fireEvent, mockRouter, renderWithProviders, screen } from "./test-utils";

// ─── Mock API queries ────────────────────────────────────────────────────────
// useGlobalSearch retourne le tuple [games, companies, creators, franchises]
// (forme useQueries). Piloté par test via mockQueries ; les appels (query,
// enabled) sont capturés pour asserter le gating < 2 chars.
type MockQuery = {
  data?: { results: unknown[] };
  isFetching?: boolean;
  isError?: boolean;
};

const emptyQuery = (): MockQuery => ({ data: { results: [] }, isFetching: false, isError: false });

let mockQueries: MockQuery[] = [emptyQuery(), emptyQuery(), emptyQuery(), emptyQuery()];
const mockUseGlobalSearch = jest.fn((_query: string, _enabled: boolean) => mockQueries);

jest.mock("@/api/queries", () => ({
  api: {
    useGlobalSearch: (query: string, enabled: boolean) => mockUseGlobalSearch(query, enabled),
  },
}));

// Import APRÈS les mocks.
import SearchScreen from "@/../app/(app)/search";

const SEARCH_DEBOUNCE_MS = 250;

const GAME = {
  id: 1,
  name: "Zelda TOTK",
  slug: "zelda-totk",
  assets: [],
  first_release_year: 2023,
  category: "MAIN_GAME",
};

/** Charge les 4 sections avec un résultat chacune. */
function loadAllResults() {
  mockQueries = [
    { data: { results: [GAME] }, isFetching: false, isError: false },
    { data: { results: [{ slug: "nintendo", name: "Nintendo" }] }, isFetching: false },
    { data: { results: [{ slug: "alice", name: "AliceGaming" }] }, isFetching: false },
    { data: { results: [{ slug: "mario", name: "Mario" }] }, isFetching: false },
  ];
}

/** Tape une query puis avance le debounce pour déclencher le fetch. */
function typeAndDebounce(text: string) {
  fireEvent.changeText(screen.getByTestId("global-search-input"), text);
  act(() => {
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
  });
}

function recentSearch(query: string) {
  return { query, searchedAt: new Date().toISOString() };
}

function viewedGame(slug: string, name: string) {
  return { id: 99, name, slug, assets: [], viewedAt: new Date().toISOString() };
}

describe("SearchScreen", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockQueries = [emptyQuery(), emptyQuery(), emptyQuery(), emptyQuery()];
    mockUseGlobalSearch.mockClear();
    // hydrated: true → le hydrate() au mount early-return, l'état seedé reste.
    useRecentSearchesStore.setState({ items: [], hydrated: true });
    useRecentlyViewedStore.setState({ items: [], hydrated: true });
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  // ── État avant saisie ──────────────────────────────────────────────────────

  it("sans historique → hint « Que cherches-tu ? »", () => {
    renderWithProviders(<SearchScreen />);

    expect(screen.getByText("Que cherches-tu ?")).toBeTruthy();
  });

  it("recherches récentes + vus récemment affichés avant saisie", () => {
    useRecentSearchesStore.setState({ items: [recentSearch("zelda")], hydrated: true });
    useRecentlyViewedStore.setState({
      items: [viewedGame("hollow-knight", "Hollow Knight")],
      hydrated: true,
    });

    renderWithProviders(<SearchScreen />);

    expect(screen.getByText("Recherches récentes")).toBeTruthy();
    expect(screen.getByText("zelda")).toBeTruthy();
    expect(screen.getByText("Vus récemment")).toBeTruthy();
    // getAllByText : le nom apparaît aussi dans la cover placeholder (jeu sans asset).
    expect(screen.getAllByText("Hollow Knight").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Ouvrir Hollow Knight")).toBeTruthy();
  });

  it("tap sur une recherche récente → re-remplit l'input et relance le fetch", () => {
    useRecentSearchesStore.setState({ items: [recentSearch("zelda")], hydrated: true });

    renderWithProviders(<SearchScreen />);

    fireEvent.press(screen.getByLabelText("Relancer la recherche zelda"));
    expect(screen.getByTestId("global-search-input").props.value).toBe("zelda");

    act(() => {
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });
    expect(mockUseGlobalSearch).toHaveBeenLastCalledWith("zelda", true);
  });

  it("X unitaire → supprime la recherche récente du store", () => {
    useRecentSearchesStore.setState({
      items: [recentSearch("zelda"), recentSearch("mario")],
      hydrated: true,
    });

    renderWithProviders(<SearchScreen />);

    fireEvent.press(screen.getByLabelText("Supprimer la recherche zelda"));

    expect(useRecentSearchesStore.getState().items.map((s) => s.query)).toEqual(["mario"]);
    expect(screen.queryByText("zelda")).toBeNull();
    expect(screen.getByText("mario")).toBeTruthy();
  });

  it("tap sur un jeu « Vus récemment » → navigation fiche jeu, sans add()", () => {
    useRecentlyViewedStore.setState({
      items: [viewedGame("hollow-knight", "Hollow Knight")],
      hydrated: true,
    });

    renderWithProviders(<SearchScreen />);

    fireEvent.press(screen.getByLabelText("Ouvrir Hollow Knight"));

    expect(mockRouter.push).toHaveBeenCalledWith("/(app)/games/hollow-knight");
    // Query vide au tap → aucune recherche mémorisée.
    expect(useRecentSearchesStore.getState().items).toHaveLength(0);
  });

  // ── Fetch gating ───────────────────────────────────────────────────────────

  it("query < 2 chars → fetch désactivé (enabled false)", () => {
    renderWithProviders(<SearchScreen />);

    typeAndDebounce("z");

    expect(mockUseGlobalSearch).toHaveBeenLastCalledWith("z", false);
    // L'empty state reste affiché.
    expect(screen.getByText("Que cherches-tu ?")).toBeTruthy();
  });

  // ── Résultats groupés + navigation ────────────────────────────────────────

  it("résultats groupés par entité avec leurs sections", () => {
    loadAllResults();
    renderWithProviders(<SearchScreen />);

    typeAndDebounce("zel");

    // Titres de section avec compteur (« Jeux (1) ») — le compteur est un
    // Text imbriqué, RNTL matche sur le contenu joint.
    expect(screen.getByText("Jeux (1)")).toBeTruthy();
    // getAllByText : le nom du jeu apparaît aussi dans la cover placeholder.
    expect(screen.getAllByText("Zelda TOTK").length).toBeGreaterThan(0);
    expect(screen.getByText("Studios (1)")).toBeTruthy();
    expect(screen.getByText("Nintendo")).toBeTruthy();
    expect(screen.getByText("Créateurs (1)")).toBeTruthy();
    expect(screen.getByText("AliceGaming")).toBeTruthy();
    expect(screen.getByText("Franchises (1)")).toBeTruthy();
    expect(screen.getByText("Mario")).toBeTruthy();
  });

  it("meta du jeu : année + catégorie", () => {
    loadAllResults();
    renderWithProviders(<SearchScreen />);

    typeAndDebounce("zel");

    expect(screen.getByText("2023 · Jeu")).toBeTruthy();
  });

  it.each([
    ["Ouvrir Zelda TOTK", "/(app)/games/zelda-totk"],
    ["Ouvrir Nintendo", "/(app)/studios/nintendo"],
    ["Ouvrir AliceGaming", "/(app)/creators/alice"],
    ["Ouvrir Mario", "/(app)/franchises/mario"],
  ])("tap résultat « %s » → push %s", (label, expectedPath) => {
    loadAllResults();
    renderWithProviders(<SearchScreen />);

    typeAndDebounce("zel");
    fireEvent.press(screen.getByLabelText(label));

    expect(mockRouter.push).toHaveBeenCalledWith(expectedPath);
  });

  it("tap sur un résultat → la recherche est mémorisée dans les récentes", () => {
    loadAllResults();
    renderWithProviders(<SearchScreen />);

    typeAndDebounce("zel");
    fireEvent.press(screen.getByLabelText("Ouvrir Zelda TOTK"));

    expect(useRecentSearchesStore.getState().items.map((s) => s.query)).toEqual(["zel"]);
  });

  it("onSubmitEditing → la recherche est mémorisée (trim appliqué)", () => {
    renderWithProviders(<SearchScreen />);

    fireEvent.changeText(screen.getByTestId("global-search-input"), "  hollow  ");
    fireEvent(screen.getByTestId("global-search-input"), "submitEditing");

    expect(useRecentSearchesStore.getState().items.map((s) => s.query)).toEqual(["hollow"]);
  });

  // ── États dégradés ─────────────────────────────────────────────────────────

  it("aucun résultat → EmptyState « Aucun résultat »", () => {
    // 4 endpoints répondent vide (data présent, plus de fetch en cours).
    renderWithProviders(<SearchScreen />);

    typeAndDebounce("introuvable");

    expect(screen.getByText("Aucun résultat")).toBeTruthy();
    expect(screen.getByText("Pour « introuvable » — essaie avec d'autres mots-clés.")).toBeTruthy();
  });

  it("erreur réseau sans aucun résultat → EmptyState d'erreur", () => {
    mockQueries = [
      { data: undefined, isFetching: false, isError: true },
      { data: undefined, isFetching: false, isError: true },
      { data: undefined, isFetching: false, isError: true },
      { data: undefined, isFetching: false, isError: true },
    ];
    renderWithProviders(<SearchScreen />);

    typeAndDebounce("zelda");

    expect(screen.getByText("Erreur de chargement")).toBeTruthy();
  });
});
