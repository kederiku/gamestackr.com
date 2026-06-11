/**
 * Tests pour FilterSheet, FilterSection et ActiveFiltersBar
 * (apps/mobile/src/components/browse/).
 *
 * Gaps couverts : #64 (FilterSheet + FilterSection) et #85 (câblage UI filtres),
 * fusionnés car les deux ciblent le même fichier de test.
 *
 * FilterSheet : bottom-sheet plein-écran, 5 sections, ouverture/fermeture.
 * FilterSection : collapsible card, badge de sélection, accessibilityState.
 * ActiveFiltersBar : pills de filtres actifs, removeOne, clearAll.
 *
 * Stratégie :
 *   - `@/api/queries` stubbé pour piloter les données retournées par les hooks
 *     (useGenres, useTags, usePlatforms, useCompanies, useGameYearRange).
 *   - `@/lib/useThemeSync` et `@/lib/useWindowDimensions` (via react-native)
 *     stubés pour éviter les dépendances natives de thème.
 *   - `expo-linear-gradient` stubbé (utilisé par CheckboxRow).
 *   - Les hooks `useBrowseFilters` sont instanciés via des objets `filters`
 *     manuels passés en props — on ne teste pas le hook ici (déjà couvert dans
 *     useBrowseFilters.test.tsx), seulement le câblage composant ↔ callbacks.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActiveFiltersBar } from "@/components/browse/ActiveFiltersBar";
import { FilterSection } from "@/components/browse/FilterSection";
import { FilterSheet } from "@/components/browse/FilterSheet";
import { SAFE_AREA_METRICS } from "./test-utils";

// ─── Mocks globaux ───────────────────────────────────────────────────────────

// Thème : retourne toutes les clés utilisées par FilterSheet/FilterSection/
// CheckboxRow/CheckboxListSection/ActiveFiltersBar.
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({
    bg: "#111",
    bgElevated: "#1a1a1a",
    bgChip: "#222",
    bgChipActive: "#333",
    accentMuted: "#7c3aed",
    accentTo: "#7c3aed",
    text: "#ffffff",
    textMuted: "#888888",
    textDim: "#555555",
  }),
  useShadow: () => ({}),
}));

// LinearGradient (utilisé par CheckboxRow quand checked=true) → wrapper passif.
jest.mock("expo-linear-gradient", () => ({
  LinearGradient: ({ children }: { children?: ReactNode }) => children ?? null,
}));

// Haptics : déjà mocké dans jest.setup.ts (expo-haptics), pas de redéclaration.

// Données API pilotables par test.
const mockGenres = [
  { id: 1, name: "Action" },
  { id: 2, name: "RPG" },
];
const mockTags = [{ id: 10, name: "Coop" }];
const mockPlatforms = [{ id: 5, name: "PC", manufacturer: undefined, release_year: 2000 }];
const mockCompanies = [{ id: 20, name: "CD Projekt" }];
const mockGameYearRange = { min: 1985, max: 2024 };

jest.mock("@/api/queries", () => ({
  api: {
    useGenres: () => ({ data: mockGenres }),
    useTags: () => ({ data: mockTags }),
    usePlatforms: () => ({ data: mockPlatforms }),
    useCompanies: () => ({ data: mockCompanies }),
    useFranchises: () => ({ data: [] }),
    useGameYearRange: () => ({ data: mockGameYearRange }),
  },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Wrapper minimal : SafeAreaProvider pour les insets. */
function Wrapper({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{children}</SafeAreaProvider>;
}

function renderWith(ui: React.ReactElement) {
  return render(ui, { wrapper: Wrapper });
}

/** Objet `filters` minimal suffisant pour FilterSheet et ActiveFiltersBar. */
function makeFilters(overrides: {
  genreIds?: number[];
  platformIds?: number[];
  tagIds?: number[];
  studioIds?: number[];
  franchiseId?: number;
  yearMin?: number;
  yearMax?: number;
  toggleGenre?: jest.Mock;
  togglePlatform?: jest.Mock;
  toggleTag?: jest.Mock;
  toggleStudio?: jest.Mock;
  setYearRange?: jest.Mock;
  removeOne?: jest.Mock;
  clearAll?: jest.Mock;
}) {
  const applied = {
    genreIds: overrides.genreIds ?? [],
    platformIds: overrides.platformIds ?? [],
    tagIds: overrides.tagIds ?? [],
    studioIds: overrides.studioIds ?? [],
    franchiseId: overrides.franchiseId,
    yearMin: overrides.yearMin,
    yearMax: overrides.yearMax,
    ordering: "-created_at" as const,
  };
  return {
    applied,
    filters: {},
    hasActiveFilters: applied.genreIds.length > 0 || applied.platformIds.length > 0,
    search: "",
    setSearch: jest.fn(),
    setOrdering: jest.fn(),
    toggleGenre: overrides.toggleGenre ?? jest.fn(),
    togglePlatform: overrides.togglePlatform ?? jest.fn(),
    toggleTag: overrides.toggleTag ?? jest.fn(),
    toggleStudio: overrides.toggleStudio ?? jest.fn(),
    setFranchise: jest.fn(),
    setYearRange: overrides.setYearRange ?? jest.fn(),
    removeOne: overrides.removeOne ?? jest.fn(),
    clearAll: overrides.clearAll ?? jest.fn(),
  };
}

// ─── FilterSection ────────────────────────────────────────────────────────────

describe("FilterSection", () => {
  it("fermée par défaut : les enfants ne sont pas rendus", () => {
    renderWith(<FilterSection title="Genre">{null}</FilterSection>);
    // accessibilityState.expanded = false → contenu masqué
    const btn = screen.getByRole("button");
    expect(btn.props.accessibilityState.expanded).toBe(false);
  });

  it("defaultOpen=true : les enfants sont visibles", () => {
    renderWith(
      <FilterSection title="Genre" defaultOpen>
        {null}
      </FilterSection>,
    );
    const btn = screen.getByRole("button");
    expect(btn.props.accessibilityState.expanded).toBe(true);
  });

  it("badge selectedCount > 0 affiché", () => {
    renderWith(
      <FilterSection title="Genre" selectedCount={3}>
        {null}
      </FilterSection>,
    );
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("badge absent quand selectedCount = 0", () => {
    renderWith(
      <FilterSection title="Genre" selectedCount={0}>
        {null}
      </FilterSection>,
    );
    // "0" ne doit pas apparaître comme badge
    expect(screen.queryByText("0")).toBeNull();
  });

  it("tap toggle expand/collapse (closed → open)", () => {
    renderWith(<FilterSection title="Genre">{null}</FilterSection>);
    const btn = screen.getByRole("button");
    expect(btn.props.accessibilityState.expanded).toBe(false);
    fireEvent.press(btn);
    // Après le tap, la section est ouverte
    expect(screen.getByRole("button").props.accessibilityState.expanded).toBe(true);
  });

  it("tap toggle expand/collapse (open → closed)", () => {
    renderWith(
      <FilterSection title="Genre" defaultOpen>
        {null}
      </FilterSection>,
    );
    const btn = screen.getByRole("button");
    expect(btn.props.accessibilityState.expanded).toBe(true);
    fireEvent.press(btn);
    expect(screen.getByRole("button").props.accessibilityState.expanded).toBe(false);
  });
});

// ─── FilterSheet ─────────────────────────────────────────────────────────────

describe("FilterSheet", () => {
  it("open=false → Modal non visible (titre 'Filtres' absent)", () => {
    const filters = makeFilters({});
    renderWith(<FilterSheet filters={filters as never} open={false} onClose={jest.fn()} />);
    // Quand visible=false le Modal RN ne monte pas ses enfants dans le DOM de test
    expect(screen.queryByText("Filtres")).toBeNull();
  });

  it("open=true → les 5 sections sont rendues", () => {
    const filters = makeFilters({});
    renderWith(<FilterSheet filters={filters as never} open onClose={jest.fn()} />);
    // Titre principal du sheet
    expect(screen.getByText("Filtres")).toBeTruthy();
    // Titres des 5 sections (accessibilityLabel contient le titre)
    expect(screen.getByText("Genre")).toBeTruthy();
    expect(screen.getByText("Plateforme")).toBeTruthy();
    expect(screen.getByText("Tag")).toBeTruthy();
    expect(screen.getByText("Année")).toBeTruthy();
    expect(screen.getByText("Studio / Éditeur")).toBeTruthy();
  });

  it("bouton X appelle onClose", () => {
    const onClose = jest.fn();
    const filters = makeFilters({});
    renderWith(<FilterSheet filters={filters as never} open onClose={onClose} />);
    fireEvent.press(screen.getByLabelText("Fermer les filtres"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("tap backdrop appelle onClose", () => {
    const onClose = jest.fn();
    const filters = makeFilters({});
    renderWith(<FilterSheet filters={filters as never} open onClose={onClose} />);
    // Le backdrop est le Pressable externe avec accessibilityLabel="Fermer"
    fireEvent.press(screen.getByLabelText("Fermer"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("toggle d'une checkbox Genre invoque toggleGenre avec le bon id", () => {
    const toggleGenre = jest.fn();
    const filters = makeFilters({ toggleGenre });
    renderWith(<FilterSheet filters={filters as never} open onClose={jest.fn()} />);

    // La section Genre est fermée par défaut — on l'ouvre d'abord.
    // On cherche le bouton "Genre" (accessibilityLabel contient "Genre")
    const genreButtons = screen.getAllByRole("button");
    const genreSectionBtn = genreButtons.find((b) => b.props.accessibilityLabel?.includes("Genre"));
    if (!genreSectionBtn) throw new Error("En-tête de section Genre introuvable");
    fireEvent.press(genreSectionBtn);

    // Maintenant les checkboxes sont visibles — tap sur "Action" (id=1)
    const actionCheckbox = screen.getByLabelText("Action");
    fireEvent.press(actionCheckbox);
    expect(toggleGenre).toHaveBeenCalledTimes(1);
    expect(toggleGenre).toHaveBeenCalledWith(1);
  });

  it("toggle d'une checkbox Studio invoque toggleStudio avec le bon id", () => {
    const toggleStudio = jest.fn();
    const filters = makeFilters({ toggleStudio });
    renderWith(<FilterSheet filters={filters as never} open onClose={jest.fn()} />);

    // Ouvre la section Studio / Éditeur
    const studioButtons = screen.getAllByRole("button");
    const studioSectionBtn = studioButtons.find((b) =>
      b.props.accessibilityLabel?.includes("Studio"),
    );
    if (!studioSectionBtn) throw new Error("En-tête de section Studio introuvable");
    fireEvent.press(studioSectionBtn);

    // Tap sur "CD Projekt" (id=20)
    const cdpCheckbox = screen.getByLabelText("CD Projekt");
    fireEvent.press(cdpCheckbox);
    expect(toggleStudio).toHaveBeenCalledTimes(1);
    expect(toggleStudio).toHaveBeenCalledWith(20);
  });

  it("la fermeture (X) ne modifie pas l'état des filtres (mode live)", () => {
    // Confirme que onClose ne déclenche pas clearAll ou reset
    const clearAll = jest.fn();
    const onClose = jest.fn();
    const filters = makeFilters({ clearAll, genreIds: [1] });
    renderWith(<FilterSheet filters={filters as never} open onClose={onClose} />);
    fireEvent.press(screen.getByLabelText("Fermer les filtres"));
    expect(clearAll).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

// ─── ActiveFiltersBar ────────────────────────────────────────────────────────

describe("ActiveFiltersBar", () => {
  it("aucun filtre actif → rend null (rien dans le DOM)", () => {
    const filters = makeFilters({});
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("une pill par genre sélectionné avec le nom résolu", () => {
    const filters = makeFilters({ genreIds: [1] });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    // Le nom "Action" doit être visible (résolution depuis mockGenres)
    expect(screen.getByText("Action")).toBeTruthy();
    expect(screen.getByLabelText("Retirer le filtre Genre Action")).toBeTruthy();
  });

  it("fallback '#<id>' quand le genre n'est pas dans la liste (liste en chargement)", () => {
    const filters = makeFilters({ genreIds: [999] }); // id inexistant dans mockGenres
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    expect(screen.getByText("#999")).toBeTruthy();
  });

  it("une pill Franchise quand franchiseId est défini", () => {
    const filters = makeFilters({ franchiseId: 7 });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    // franchise id=7 n'est pas dans mockFranchises → fallback #7
    expect(screen.getByText("Franchise")).toBeTruthy();
  });

  it("pill 'Année' avec min et max définis → format '<min> — <max>'", () => {
    const filters = makeFilters({ yearMin: 2010, yearMax: 2020 });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    expect(screen.getByText("2010 — 2020")).toBeTruthy();
    expect(screen.getByText("Année")).toBeTruthy();
  });

  it("pill 'Année' avec seulement yearMin → '2010 — …'", () => {
    const filters = makeFilters({ yearMin: 2010 });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    expect(screen.getByText("2010 — …")).toBeTruthy();
  });

  it("pill 'Année' avec seulement yearMax → '… — 2020'", () => {
    const filters = makeFilters({ yearMax: 2020 });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    expect(screen.getByText("… — 2020")).toBeTruthy();
  });

  it("tap sur une pill genre appelle removeOne('genre', id)", () => {
    const removeOne = jest.fn();
    const filters = makeFilters({ genreIds: [1], removeOne });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    fireEvent.press(screen.getByLabelText("Retirer le filtre Genre Action"));
    expect(removeOne).toHaveBeenCalledTimes(1);
    expect(removeOne).toHaveBeenCalledWith("genre", 1);
  });

  it("tap sur une pill platform appelle removeOne('platform', id)", () => {
    const removeOne = jest.fn();
    const filters = makeFilters({ platformIds: [5], removeOne });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    fireEvent.press(screen.getByLabelText("Retirer le filtre Plateforme PC"));
    expect(removeOne).toHaveBeenCalledWith("platform", 5);
  });

  it("tap sur une pill tag appelle removeOne('tag', id)", () => {
    const removeOne = jest.fn();
    const filters = makeFilters({ tagIds: [10], removeOne });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    fireEvent.press(screen.getByLabelText("Retirer le filtre Tag Coop"));
    expect(removeOne).toHaveBeenCalledWith("tag", 10);
  });

  it("tap sur une pill studio appelle removeOne('studio', id)", () => {
    const removeOne = jest.fn();
    const filters = makeFilters({ studioIds: [20], removeOne });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    fireEvent.press(screen.getByLabelText("Retirer le filtre Studio CD Projekt"));
    expect(removeOne).toHaveBeenCalledWith("studio", 20);
  });

  it("tap sur une pill Année appelle removeOne('year') sans id", () => {
    const removeOne = jest.fn();
    const filters = makeFilters({ yearMin: 2010, yearMax: 2020, removeOne });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    // La pill Année n'a pas de kind particulier en accessibilityLabel, mais
    // elle a un accessibilityLabel "Retirer le filtre Année <label>"
    fireEvent.press(screen.getByLabelText("Retirer le filtre Année 2010 — 2020"));
    expect(removeOne).toHaveBeenCalledWith("year", undefined);
  });

  it("bouton 'Tout effacer' appelle clearAll", () => {
    const clearAll = jest.fn();
    const filters = makeFilters({ genreIds: [1], clearAll });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    fireEvent.press(screen.getByLabelText("Effacer tous les filtres"));
    expect(clearAll).toHaveBeenCalledTimes(1);
  });

  it("plusieurs filtres → pills multiples + bouton 'Tout effacer'", () => {
    const filters = makeFilters({ genreIds: [1, 2], platformIds: [5] });
    renderWith(<ActiveFiltersBar filters={filters as never} />);
    // 3 pills + 1 bouton Tout effacer = 4 boutons au total
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    expect(screen.getByText("Tout effacer")).toBeTruthy();
  });
});
