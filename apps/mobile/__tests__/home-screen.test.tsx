/**
 * Tests de l'écran Home apps/mobile/app/(app)/(tabs)/index.tsx.
 *
 * On teste la « glue écran » : la logique autour de useHomeStore.persist,
 * l'appel conditionnel à generate() avec les 4 sources (tags + genres +
 * franchises + creators — parité web), le comportement de onRefresh, et le
 * rendu conditionnel (skeleton vs rows vs erreur vs catalogue vide).
 *
 * Composants enfants lourds mockés :
 *  - HomeRow / HomeHero / HomeContinueRow / TrendingRow → no-op ou marqueur
 *    (leur logique est testée séparément)
 *  - Skeleton → View passthrough (on teste sa présence, pas son rendu)
 *
 * Hooks API mockés via jest.mock("@/api/queries") (pattern browse-screen.test).
 *
 * Pattern clé : les fonctions du store (generate, reset) sont remplacées par
 * des jest.fn() via setState() — l'écran lit generate/reset depuis le store
 * via sélecteur, donc le composant voit directement le mock.
 */

import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { FlatList } from "react-native";
import { useHomeStore } from "@/home/store";
import { mockRouter, renderWithProviders } from "./test-utils";

// ─── Mocks des composants enfants lourds ─────────────────────────────────────

jest.mock("@/components/HomeRow", () => {
  const { Text } = require("react-native");
  return {
    HomeRow: ({ row }: { row: { key: string } }) =>
      require("react").createElement(Text, { testID: `home-row-${row.key}` }, row.key),
  };
});

jest.mock("@/components/home/HomeHero", () => ({
  HomeHero: () => null,
}));

jest.mock("@/components/HomeContinueRow", () => ({
  HomeContinueRow: () => null,
}));

jest.mock("@/components/home/TrendingRow", () => ({
  TrendingRow: () => null,
}));

jest.mock("@/components/Skeleton", () => ({
  Skeleton: () => {
    const { View } = require("react-native");
    return require("react").createElement(View, { testID: "skeleton" });
  },
}));

// ─── Mock API queries ─────────────────────────────────────────────────────────
// Chaque source expose {data, isError, refetch} — pilotée par test.
let mockMe: Record<string, unknown> = { data: undefined };
let mockTags: Record<string, unknown> = { data: undefined };
let mockGenres: Record<string, unknown> = { data: undefined };
let mockFranchises: Record<string, unknown> = { data: undefined };
let mockCreators: Record<string, unknown> = { data: undefined };

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => mockMe,
    useTags: () => mockTags,
    useGenres: () => mockGenres,
    useFranchises: () => mockFranchises,
    useEligibleCreators: (min: number) => {
      mockCapturedMinPlaylists = min;
      return mockCreators;
    },
  },
}));
let mockCapturedMinPlaylists: number | null = null;

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed", textMuted: "#888", text: "#fff" }),
}));

// Import APRÈS les mocks.
import HomeScreen from "@/../app/(app)/(tabs)/index";

const FAKE_TAGS = [
  { id: 1, name: "Action", slug: "action", games_count: 12 },
  { id: 2, name: "RPG", slug: "rpg", games_count: 15 },
];
const FAKE_GENRES = [{ id: 3, name: "Aventure", slug: "aventure", games_count: 20 }];
const FAKE_FRANCHISES = [{ id: 4, name: "Zelda", slug: "zelda", games_count: 11 }];
const FAKE_CREATORS = [{ name: "Alice", slug: "alice", playlists_count: 30 }];

/** Charge les 4 sources avec des fixtures valides. */
function loadAllSources() {
  mockTags = { data: FAKE_TAGS };
  mockGenres = { data: FAKE_GENRES };
  mockFranchises = { data: FAKE_FRANCHISES };
  mockCreators = { data: FAKE_CREATORS };
}

function renderScreen() {
  return renderWithProviders(<HomeScreen />, { toast: false });
}

describe("HomeScreen", () => {
  // Fonctions mock réutilisées : remplacent generate/reset dans le store pour
  // que l'écran les voie directement via son sélecteur.
  let mockGenerate: jest.Mock;
  let mockReset: jest.Mock;

  beforeEach(() => {
    mockMe = { data: undefined };
    mockTags = { data: undefined };
    mockGenres = { data: undefined };
    mockFranchises = { data: undefined };
    mockCreators = { data: undefined };
    mockCapturedMinPlaylists = null;
    jest.restoreAllMocks();

    mockGenerate = jest.fn();
    mockReset = jest.fn();
    useHomeStore.setState({
      rowOrder: null,
      visibleCount: 3,
      generate: mockGenerate,
      reset: mockReset,
    });
  });

  afterEach(() => {
    // Restaure les vraies implémentations du store pour les autres suites.
    useHomeStore.setState(useHomeStore.getInitialState?.() ?? { rowOrder: null, visibleCount: 3 });
  });

  // ── (1) generate() avec les 4 sources ────────────────────────────────────

  it("4 sources chargées + store hydraté → generate({tags, genres, franchises, creators})", async () => {
    loadAllSources();

    renderScreen();

    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledTimes(1);
      expect(mockGenerate).toHaveBeenCalledWith({
        tags: FAKE_TAGS,
        genres: FAKE_GENRES,
        franchises: FAKE_FRANCHISES,
        creators: FAKE_CREATORS,
      });
    });
  });

  it("creators éligibles demandés avec le seuil 15 (parité web)", () => {
    loadAllSources();
    renderScreen();
    expect(mockCapturedMinPlaylists).toBe(15);
  });

  it("une source manquante (creators) → generate() PAS appelé", () => {
    loadAllSources();
    mockCreators = { data: undefined };

    renderScreen();

    expect(mockGenerate).not.toHaveBeenCalled();
  });

  it("sources vides → generate() quand même appelé (fresh seed toléré)", async () => {
    mockTags = { data: [] };
    mockGenres = { data: [] };
    mockFranchises = { data: [] };
    mockCreators = { data: [] };

    renderScreen();

    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledWith({
        tags: [],
        genres: [],
        franchises: [],
        creators: [],
      });
    });
  });

  // ── (2) rowOrder persisté → generate() ne l'écrase PAS ───────────────────

  it("rowOrder déjà persisté → generate() PAS appelé (pas de re-shuffle)", () => {
    useHomeStore.setState({
      rowOrder: [{ kind: "tag", id: 1, slug: "action", title: "Action", key: "tag:1" }],
    });
    loadAllSources();

    renderScreen();

    expect(mockGenerate).not.toHaveBeenCalled();
  });

  // ── (3) rowOrder null → HomeSkeleton visible ─────────────────────────────

  it("rowOrder null → skeleton visible (pas de rows)", async () => {
    useHomeStore.setState({ rowOrder: null });

    renderScreen();

    await waitFor(() => {
      expect(screen.getAllByTestId("skeleton").length).toBeGreaterThan(0);
    });
  });

  it("rowOrder non null → rows rendues + 'À découvrir', pas de skeleton", async () => {
    useHomeStore.setState({
      rowOrder: [
        { kind: "tag", id: 1, slug: "action", title: "Action", key: "tag:1" },
        { kind: "genre", id: 2, slug: "rpg", title: "RPG", key: "genre:2" },
      ],
      visibleCount: 3,
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("home-row-tag:1")).toBeTruthy();
      expect(screen.getByTestId("home-row-genre:2")).toBeTruthy();
    });
    expect(screen.getByText("À découvrir")).toBeTruthy();
    expect(screen.queryAllByTestId("skeleton")).toHaveLength(0);
  });

  // ── (4) Slice par visibleCount ────────────────────────────────────────────

  it("seules visibleCount rows sont rendues (slice du rowOrder)", async () => {
    useHomeStore.setState({
      rowOrder: [
        { kind: "tag", id: 1, slug: "action", title: "Action", key: "tag:1" },
        { kind: "tag", id: 2, slug: "rpg", title: "RPG", key: "tag:2" },
        { kind: "tag", id: 3, slug: "aventure", title: "Aventure", key: "tag:3" },
      ],
      visibleCount: 2,
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("home-row-tag:1")).toBeTruthy();
      expect(screen.getByTestId("home-row-tag:2")).toBeTruthy();
    });
    // La 3e row dépasse visibleCount=2 → non rendue.
    expect(screen.queryByTestId("home-row-tag:3")).toBeNull();
  });

  // ── (5) État erreur d'une source ──────────────────────────────────────────

  it("source en erreur + rowOrder null → EmptyState erreur, pas de skeleton", async () => {
    const refetchTags = jest.fn();
    loadAllSources();
    mockTags = { data: undefined, isError: true, refetch: refetchTags };

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Erreur de chargement")).toBeTruthy();
    });
    expect(screen.queryAllByTestId("skeleton")).toHaveLength(0);
    expect(mockGenerate).not.toHaveBeenCalled();
  });

  it("bouton Réessayer → refetch des 4 sources", async () => {
    const refetchTags = jest.fn();
    const refetchGenres = jest.fn();
    const refetchFranchises = jest.fn();
    const refetchCreators = jest.fn();
    mockTags = { data: undefined, isError: true, refetch: refetchTags };
    mockGenres = { data: FAKE_GENRES, refetch: refetchGenres };
    mockFranchises = { data: FAKE_FRANCHISES, refetch: refetchFranchises };
    mockCreators = { data: FAKE_CREATORS, refetch: refetchCreators };

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Erreur de chargement")).toBeTruthy();
    });
    fireEvent.press(screen.getByLabelText("Réessayer"));
    expect(refetchTags).toHaveBeenCalled();
    expect(refetchGenres).toHaveBeenCalled();
    expect(refetchFranchises).toHaveBeenCalled();
    expect(refetchCreators).toHaveBeenCalled();
  });

  it("source en erreur MAIS rowOrder persisté → rows rendues (pas d'écran d'erreur)", async () => {
    mockTags = { data: undefined, isError: true, refetch: jest.fn() };
    useHomeStore.setState({
      rowOrder: [{ kind: "tag", id: 1, slug: "action", title: "Action", key: "tag:1" }],
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("home-row-tag:1")).toBeTruthy();
    });
    expect(screen.queryByText("Erreur de chargement")).toBeNull();
  });

  // ── (6) Catalogue vide ────────────────────────────────────────────────────

  it("rowOrder vide → EmptyState catalogue + CTA vers le tab browse", async () => {
    useHomeStore.setState({ rowOrder: [] });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Catalogue en cours de chargement")).toBeTruthy();
    });
    // Pas de titre « À découvrir » sans rows.
    expect(screen.queryByText("À découvrir")).toBeNull();

    fireEvent.press(screen.getByLabelText("Explorer le catalogue"));
    expect(mockRouter.push).toHaveBeenCalledWith("/(app)/(tabs)/browse");
  });

  // ── (7) Header affiche username ?? 'Anonyme' ─────────────────────────────

  it("header affiche le username de l'utilisateur connecté", async () => {
    mockMe = { data: { username: "alice", id: 1 } };

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("alice")).toBeTruthy();
    });
  });

  it("header affiche 'Anonyme' quand aucun user n'est chargé", async () => {
    mockMe = { data: undefined };

    renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Anonyme")).toBeTruthy();
    });
  });

  it("icône loupe du header → push /(app)/search", async () => {
    renderScreen();

    await waitFor(() => {
      expect(screen.getByLabelText("Rechercher")).toBeTruthy();
    });
    fireEvent.press(screen.getByLabelText("Rechercher"));
    expect(mockRouter.push).toHaveBeenCalledWith("/(app)/search");
  });

  // ── (8) onRefresh : invalidateQueries sans appel à generate/reset ─────────

  it("onRefresh ne remêle PAS les rows (generate/reset non appelés)", async () => {
    const existingOrder = [
      { kind: "tag" as const, id: 1, slug: "action", title: "Action", key: "tag:1" },
    ];
    useHomeStore.setState({ rowOrder: existingOrder });

    renderScreen();

    // Récupère et déclenche le RefreshControl depuis la FlatList.
    const lists = screen.UNSAFE_queryAllByType(FlatList);
    const refreshControl = lists[0]?.props?.refreshControl;

    await act(async () => {
      await refreshControl?.props?.onRefresh?.();
    });

    // generate et reset ne doivent PAS être appelés lors d'un refresh.
    expect(mockGenerate).not.toHaveBeenCalled();
    expect(mockReset).not.toHaveBeenCalled();
    // L'ordre des rows est préservé.
    expect(useHomeStore.getState().rowOrder).toEqual(existingOrder);
  });

  // ── (9) Race d'hydratation : hasHydrated() = false au mount ──────────────

  it("store non hydraté au mount → generate PAS appelé tant que onFinishHydration ne fire pas", async () => {
    let finishHydrationCallback: (() => void) | null = null;

    jest.spyOn(useHomeStore.persist, "hasHydrated").mockReturnValue(false);
    jest.spyOn(useHomeStore.persist, "onFinishHydration").mockImplementation((cb) => {
      // cb attend le state hydraté en argument — on l'enveloppe pour exposer
      // un déclencheur sans paramètre au test.
      finishHydrationCallback = () => cb(useHomeStore.getState());
      return () => undefined;
    });

    loadAllSources();

    renderScreen();

    // Avant l'hydratation → generate PAS appelé.
    expect(mockGenerate).not.toHaveBeenCalled();

    // Déclenche la fin d'hydratation.
    act(() => {
      finishHydrationCallback?.();
    });

    // Après hydratation → generate appelé avec les sources.
    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledTimes(1);
    });
  });
});
