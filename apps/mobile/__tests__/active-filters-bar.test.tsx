/**
 * Tests pour ActiveFiltersBar
 * (apps/mobile/src/components/browse/ActiveFiltersBar.tsx).
 *
 * Gap #60 : dérivation des pills (logique useMemo), fallback '#<id>',
 * pill Franchise, pill Année avec bornes partielles, tap pill → removeOne,
 * bouton Tout effacer → clearAll.
 *
 * Le composant consomme api.useGenres/useTags/usePlatforms/useFranchises/
 * useCompanies : tous stubés pour contrôler les données sans requête réseau.
 * On passe un objet `filters` manuel (pas d'instanciation de useBrowseFilters)
 * car la logique testée est celle du composant, pas du hook.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { SAFE_AREA_METRICS } from "./test-utils";

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({
    accentMuted: "#7c3aed",
    bgChip: "#222",
    text: "#ffffff",
    textMuted: "#888888",
  }),
}));

jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) => children ?? null,
}));

// Données fixes inlinées dans la factory (Babel hoist les jest.mock avant
// les déclarations de variables — les noms non préfixés "mock" sont interdits
// dans le corps de la factory).
jest.mock("@/api/queries", () => ({
  api: {
    useGenres: () => ({
      data: [
        { id: 1, name: "Action" },
        { id: 2, name: "RPG" },
      ],
    }),
    useTags: () => ({ data: [{ id: 10, name: "Coop" }] }),
    usePlatforms: () => ({
      data: [
        { id: 5, name: "PC", manufacturer: undefined, release_year: null },
        { id: 6, name: "PS5", manufacturer: { id: 1, name: "Sony" }, release_year: 2020 },
      ],
    }),
    useFranchises: () => ({ data: [{ id: 7, name: "The Witcher" }] }),
    useCompanies: () => ({ data: [{ id: 20, name: "CD Projekt" }] }),
  },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

function Wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function buildFilters(opts: {
  genreIds?: number[];
  platformIds?: number[];
  tagIds?: number[];
  studioIds?: number[];
  franchiseId?: number;
  yearMin?: number;
  yearMax?: number;
  removeOne?: jest.Mock;
  clearAll?: jest.Mock;
}) {
  return {
    applied: {
      genreIds: opts.genreIds ?? [],
      platformIds: opts.platformIds ?? [],
      tagIds: opts.tagIds ?? [],
      studioIds: opts.studioIds ?? [],
      franchiseId: opts.franchiseId,
      yearMin: opts.yearMin,
      yearMax: opts.yearMax,
      ordering: "-created_at" as const,
    },
    filters: {},
    hasActiveFilters: false,
    search: "",
    setSearch: jest.fn(),
    setOrdering: jest.fn(),
    toggleGenre: jest.fn(),
    togglePlatform: jest.fn(),
    toggleTag: jest.fn(),
    toggleStudio: jest.fn(),
    setFranchise: jest.fn(),
    setYearRange: jest.fn(),
    removeOne: opts.removeOne ?? jest.fn(),
    clearAll: opts.clearAll ?? jest.fn(),
  };
}

function renderBar(filters: ReturnType<typeof buildFilters>) {
  return render(<ActiveFiltersBar filters={filters as never} />, { wrapper: Wrapper });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("ActiveFiltersBar", () => {
  // ── État vide ───────────────────────────────────────────────────────────────

  it("aucun filtre → rend null (aucun bouton)", () => {
    renderBar(buildFilters({}));
    expect(screen.queryByRole("button")).toBeNull();
  });

  // ── Dérivation des pills ────────────────────────────────────────────────────

  it("une pill par genre sélectionné avec le nom résolu depuis la liste", () => {
    renderBar(buildFilters({ genreIds: [1, 2] }));
    expect(screen.getByText("Action")).toBeTruthy();
    expect(screen.getByText("RPG")).toBeTruthy();
  });

  it("fallback '#<id>' quand le genre n'est pas dans la liste (données en chargement)", () => {
    renderBar(buildFilters({ genreIds: [999] }));
    expect(screen.getByText("#999")).toBeTruthy();
  });

  it("une pill par platform avec le nom résolu", () => {
    renderBar(buildFilters({ platformIds: [5] }));
    expect(screen.getByText("PC")).toBeTruthy();
    expect(screen.getByText("Plateforme")).toBeTruthy();
  });

  it("une pill par tag avec le nom résolu", () => {
    renderBar(buildFilters({ tagIds: [10] }));
    expect(screen.getByText("Coop")).toBeTruthy();
    expect(screen.getByText("Tag")).toBeTruthy();
  });

  it("une pill par studio avec le nom résolu", () => {
    renderBar(buildFilters({ studioIds: [20] }));
    expect(screen.getByText("CD Projekt")).toBeTruthy();
    expect(screen.getByText("Studio")).toBeTruthy();
  });

  it("une pill Franchise avec le nom résolu quand franchiseId est défini", () => {
    renderBar(buildFilters({ franchiseId: 7 }));
    expect(screen.getByText("Franchise")).toBeTruthy();
    expect(screen.getByText("The Witcher")).toBeTruthy();
  });

  it("pill Franchise avec fallback '#<id>' quand la franchise est inconnue", () => {
    renderBar(buildFilters({ franchiseId: 42 }));
    expect(screen.getByText("Franchise")).toBeTruthy();
    expect(screen.getByText("#42")).toBeTruthy();
  });

  it("pill Année : yearMin et yearMax → '<min> — <max>'", () => {
    renderBar(buildFilters({ yearMin: 2010, yearMax: 2020 }));
    expect(screen.getByText("Année")).toBeTruthy();
    expect(screen.getByText("2010 — 2020")).toBeTruthy();
  });

  it("pill Année : yearMin seul → '<min> — …'", () => {
    renderBar(buildFilters({ yearMin: 2015 }));
    expect(screen.getByText("2015 — …")).toBeTruthy();
  });

  it("pill Année : yearMax seul → '… — <max>'", () => {
    renderBar(buildFilters({ yearMax: 2018 }));
    expect(screen.getByText("… — 2018")).toBeTruthy();
  });

  it("ni yearMin ni yearMax → pas de pill Année", () => {
    renderBar(buildFilters({ genreIds: [1] }));
    expect(screen.queryByText("Année")).toBeNull();
  });

  // ── Interactions : removeOne ────────────────────────────────────────────────

  it("tap pill genre → removeOne('genre', id)", () => {
    const removeOne = jest.fn();
    renderBar(buildFilters({ genreIds: [1], removeOne }));
    fireEvent.press(screen.getByLabelText("Retirer le filtre Genre Action"));
    expect(removeOne).toHaveBeenCalledTimes(1);
    expect(removeOne).toHaveBeenCalledWith("genre", 1);
  });

  it("tap pill platform → removeOne('platform', id)", () => {
    const removeOne = jest.fn();
    renderBar(buildFilters({ platformIds: [5], removeOne }));
    fireEvent.press(screen.getByLabelText("Retirer le filtre Plateforme PC"));
    expect(removeOne).toHaveBeenCalledWith("platform", 5);
  });

  it("tap pill tag → removeOne('tag', id)", () => {
    const removeOne = jest.fn();
    renderBar(buildFilters({ tagIds: [10], removeOne }));
    fireEvent.press(screen.getByLabelText("Retirer le filtre Tag Coop"));
    expect(removeOne).toHaveBeenCalledWith("tag", 10);
  });

  it("tap pill studio → removeOne('studio', id)", () => {
    const removeOne = jest.fn();
    renderBar(buildFilters({ studioIds: [20], removeOne }));
    fireEvent.press(screen.getByLabelText("Retirer le filtre Studio CD Projekt"));
    expect(removeOne).toHaveBeenCalledWith("studio", 20);
  });

  it("tap pill franchise → removeOne('franchise', id)", () => {
    const removeOne = jest.fn();
    renderBar(buildFilters({ franchiseId: 7, removeOne }));
    fireEvent.press(screen.getByLabelText("Retirer le filtre Franchise The Witcher"));
    expect(removeOne).toHaveBeenCalledWith("franchise", 7);
  });

  it("tap pill Année → removeOne('year') sans id", () => {
    const removeOne = jest.fn();
    renderBar(buildFilters({ yearMin: 2010, yearMax: 2020, removeOne }));
    fireEvent.press(screen.getByLabelText("Retirer le filtre Année 2010 — 2020"));
    // kind='year', id=undefined
    expect(removeOne).toHaveBeenCalledWith("year", undefined);
  });

  // ── Bouton Tout effacer ──────────────────────────────────────────────────────

  it("bouton 'Tout effacer' → clearAll()", () => {
    const clearAll = jest.fn();
    renderBar(buildFilters({ genreIds: [1], clearAll }));
    fireEvent.press(screen.getByLabelText("Effacer tous les filtres"));
    expect(clearAll).toHaveBeenCalledTimes(1);
  });

  it("bouton 'Tout effacer' n'appelle pas removeOne", () => {
    const removeOne = jest.fn();
    const clearAll = jest.fn();
    renderBar(buildFilters({ genreIds: [1], removeOne, clearAll }));
    fireEvent.press(screen.getByLabelText("Effacer tous les filtres"));
    expect(removeOne).not.toHaveBeenCalled();
  });

  // ── Combinaisons multiples ───────────────────────────────────────────────────

  it("plusieurs filtres → une pill par filtre + bouton Tout effacer", () => {
    renderBar(buildFilters({ genreIds: [1, 2], platformIds: [5], tagIds: [10] }));
    // 4 pills (Action, RPG, PC, Coop) + 1 bouton Tout effacer = 5 buttons
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBe(5);
    expect(screen.getByText("Tout effacer")).toBeTruthy();
  });
});
