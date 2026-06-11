/**
 * Tests de l'écran Home apps/mobile/app/(app)/(tabs)/index.tsx.
 *
 * On teste la « glue écran » : la logique autour de useHomeStore.persist,
 * l'appel conditionnel à generate(), le comportement de onRefresh, et le
 * rendu conditionnel (skeleton vs rows vs header).
 *
 * Composants enfants lourds mockés :
 *  - HomeRow / HomeContinueRow → no-op (leur logique est testée séparément)
 *  - Skeleton → View passthrough (on teste sa présence, pas son rendu)
 *
 * Hooks API mockés via jest.mock("@/api/queries") (pattern browse-screen.test).
 *
 * Pattern clé : les fonctions du store (generate, reset) sont remplacées par
 * des jest.fn() via setState() — l'écran lit generate/reset depuis le store
 * via sélecteur, donc le composant voit directement le mock. Simple spyOn()
 * sur le snapshot ne suffit pas si le composant détient une ref à la fn originale.
 *
 * QueryClientProvider fourni via renderWithProviders (test-utils) car l'écran
 * appelle useQueryClient() pour invalidateQueries dans onRefresh.
 */

import { act, screen, waitFor } from "@testing-library/react-native";
import { FlatList } from "react-native";
import { useHomeStore } from "@/home/store";
import { renderWithProviders } from "./test-utils";

// ─── Mocks des composants enfants lourds ─────────────────────────────────────

jest.mock("@/components/HomeRow", () => ({
  HomeRow: ({ row }: { row: { key: string } }) => {
    const { Text } = require("react-native");
    return require("react").createElement(Text, { testID: `home-row-${row.key}` }, row.key);
  },
}));

jest.mock("@/components/HomeContinueRow", () => ({
  HomeContinueRow: () => null,
}));

jest.mock("@/components/Skeleton", () => ({
  Skeleton: () => {
    const { View } = require("react-native");
    return require("react").createElement(View, { testID: "skeleton" });
  },
}));

// ─── Mock API queries ─────────────────────────────────────────────────────────
let mockMe: Record<string, unknown> = { data: undefined };
let mockTags: Record<string, unknown> = { data: undefined };

jest.mock("@/api/queries", () => ({
  api: {
    useMe: () => mockMe,
    useTags: () => mockTags,
  },
}));

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({ accentTo: "#7c3aed" }),
}));

// Import APRÈS les mocks.
import HomeScreen from "@/../app/(app)/(tabs)/index";

const FAKE_TAGS = [
  { id: 1, name: "Action" },
  { id: 2, name: "RPG" },
];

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
    jest.restoreAllMocks();

    // Réinjecte des jest.fn() fraîches dans le store à chaque test.
    // L'écran lit `generate` et `reset` via `useHomeStore((s) => s.generate)` —
    // setState les remplace directement dans l'état courant du store.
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

  // ── (1) Race d'hydratation : store déjà hydraté → generate dès les tags ──

  it("store déjà hydraté + tags disponibles → generate() appelé au mount", async () => {
    // hasHydrated() retourne true par défaut en Jest (AsyncStorage mock rapide).
    mockTags = { data: FAKE_TAGS };

    renderScreen();

    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledTimes(1);
      expect(mockGenerate).toHaveBeenCalledWith([
        { id: 1, name: "Action" },
        { id: 2, name: "RPG" },
      ]);
    });
  });

  it("store déjà hydraté mais tags non disponibles → generate() PAS appelé", () => {
    mockTags = { data: undefined };

    renderScreen();

    // Tags absents → condition `hydrated && !rowOrder && tags` non satisfaite.
    expect(mockGenerate).not.toHaveBeenCalled();
  });

  // ── (2) rowOrder persisté → generate() ne l'écrase PAS ───────────────────

  it("rowOrder déjà persisté → generate() PAS appelé (pas de re-shuffle)", () => {
    const existingOrder = [{ kind: "recent", key: "recent" } as const];
    useHomeStore.setState({ rowOrder: existingOrder });
    mockTags = { data: FAKE_TAGS };

    renderScreen();

    // rowOrder non null → condition `!rowOrder` fausse → generate ignoré.
    expect(mockGenerate).not.toHaveBeenCalled();
  });

  // ── (3) Tags vides → generate([]) produit la row "Récents" ───────────────

  it("tags vides → generate([]) appelé pour produire la row 'Récents'", async () => {
    mockTags = { data: [] };

    renderScreen();

    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledWith([]);
    });
  });

  // ── (4) rowOrder null → HomeSkeleton visible ─────────────────────────────

  it("rowOrder null → skeleton visible (pas de rows)", async () => {
    useHomeStore.setState({ rowOrder: null });
    mockTags = { data: undefined };

    renderScreen();

    await waitFor(() => {
      expect(screen.getAllByTestId("skeleton").length).toBeGreaterThan(0);
    });
  });

  it("rowOrder non null → les rows sont rendues, pas de skeleton", async () => {
    useHomeStore.setState({
      rowOrder: [
        { kind: "recent", key: "recent" },
        { kind: "tag", id: 1, title: "Action", key: "tag:1" },
        { kind: "tag", id: 2, title: "RPG", key: "tag:2" },
      ],
      visibleCount: 3,
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("home-row-recent")).toBeTruthy();
    });
    expect(screen.queryAllByTestId("skeleton")).toHaveLength(0);
  });

  // ── (5) Slice par visibleCount ────────────────────────────────────────────

  it("seules visibleCount rows sont rendues (slice du rowOrder)", async () => {
    useHomeStore.setState({
      rowOrder: [
        { kind: "recent", key: "recent" },
        { kind: "tag", id: 1, title: "Action", key: "tag:1" },
        { kind: "tag", id: 2, title: "RPG", key: "tag:2" },
        { kind: "tag", id: 3, title: "Aventure", key: "tag:3" },
      ],
      visibleCount: 2,
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId("home-row-recent")).toBeTruthy();
      expect(screen.getByTestId("home-row-tag:1")).toBeTruthy();
    });
    // La 3e et 4e rows dépassent visibleCount=2 → non rendues.
    expect(screen.queryByTestId("home-row-tag:2")).toBeNull();
    expect(screen.queryByTestId("home-row-tag:3")).toBeNull();
  });

  // ── (6) Header affiche username ?? 'Anonyme' ─────────────────────────────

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

  // ── (7) onRefresh : invalidateQueries sans appel à generate/reset ─────────

  it("onRefresh ne remêle PAS les rows (generate/reset non appelés)", async () => {
    const existingOrder = [
      { kind: "recent", key: "recent" } as const,
      { kind: "tag" as const, id: 1, title: "Action", key: "tag:1" },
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

  // ── (8) Race d'hydratation : hasHydrated() = false au mount ──────────────

  it("store non hydraté au mount → generate PAS appelé tant que onFinishHydration ne fire pas", async () => {
    let finishHydrationCallback: (() => void) | null = null;

    jest.spyOn(useHomeStore.persist, "hasHydrated").mockReturnValue(false);
    jest.spyOn(useHomeStore.persist, "onFinishHydration").mockImplementation((cb) => {
      // cb attend le state hydraté en argument — on l'enveloppe pour exposer
      // un déclencheur sans paramètre au test.
      finishHydrationCallback = () => cb(useHomeStore.getState());
      return () => undefined;
    });

    mockTags = { data: FAKE_TAGS };

    renderScreen();

    // Avant l'hydratation → generate PAS appelé.
    expect(mockGenerate).not.toHaveBeenCalled();

    // Déclenche la fin d'hydratation.
    act(() => {
      finishHydrationCallback?.();
    });

    // Après hydratation → generate appelé avec les tags.
    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledTimes(1);
    });
  });
});
