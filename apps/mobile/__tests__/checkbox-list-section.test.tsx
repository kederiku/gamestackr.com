/**
 * Tests CheckboxListSection — recherche, pagination, toggle, états vides.
 *
 * Cas couverts :
 * (1) items undefined ou vides → rend null
 * (2) tri alphabétique des items affichés (localeCompare)
 * (3) pagination : pageSize items visibles + bouton "Afficher plus (n)" ; tap → +pageSize ;
 *     bouton absent quand tout est affiché
 * (4) recherche : filtre case-insensitive, bypass pagination, "Aucun résultat" si rien,
 *     bouton X efface la query
 * (5) checked dérivé de selectedIds.includes ; tap → onToggle(id)
 */

import { fireEvent, screen } from "@testing-library/react-native";
import { CheckboxListSection } from "@/components/browse/sections/CheckboxListSection";
import { renderWithProviders } from "./test-utils";

// ─── Mocks ───────────────────────────────────────────────────────────────────

// useColors : clés consommées par CheckboxListSection + CheckboxRow + FilterSection.
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({
    bgChip: "#222",
    bgChipActive: "#333",
    text: "#fff",
    textMuted: "#666",
    accentMuted: "#7c3aed",
    accentTo: "#7c3aed",
    bgElevated: "#111",
  }),
}));

// expo-linear-gradient : requis par CheckboxRow (gradient sur la checkbox cochée).
jest.mock("expo-linear-gradient", () => {
  const { View } = require("react-native");
  return { LinearGradient: View };
});

// ─── Données de test ─────────────────────────────────────────────────────────

// 12 items pour tester la pagination avec le pageSize par défaut (10).
const ITEMS_12 = [
  { id: 1, name: "Zelda" },
  { id: 2, name: "Mario" },
  { id: 3, name: "Donkey Kong" },
  { id: 4, name: "Metroid" },
  { id: 5, name: "Kirby" },
  { id: 6, name: "Pikmin" },
  { id: 7, name: "F-Zero" },
  { id: 8, name: "Star Fox" },
  { id: 9, name: "Fire Emblem" },
  { id: 10, name: "Xenoblade" },
  { id: 11, name: "Bayonetta" },
  { id: 12, name: "Arms" },
];

// ─── Helper ──────────────────────────────────────────────────────────────────

function renderSection(
  props: {
    items?: { id: number; name: string }[] | undefined;
    selectedIds?: number[];
    onToggle?: jest.Mock;
    pageSize?: number;
  } = {},
) {
  const onToggle = props.onToggle ?? jest.fn();
  return {
    onToggle,
    ...renderWithProviders(
      <CheckboxListSection
        title="Genres"
        items={props.items}
        selectedIds={props.selectedIds ?? []}
        onToggle={onToggle}
        pageSize={props.pageSize}
      />,
    ),
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("CheckboxListSection", () => {
  describe("items vides ou undefined → rend null", () => {
    it("items undefined → rien rendu", () => {
      renderSection({ items: undefined });
      expect(screen.queryByRole("button", { name: /genres/i })).toBeNull();
    });

    it("items tableau vide → rien rendu", () => {
      renderSection({ items: [] });
      expect(screen.queryByRole("button", { name: /genres/i })).toBeNull();
    });
  });

  describe("tri alphabétique", () => {
    it("items affichés dans l'ordre alpha (localeCompare)", () => {
      renderSection({
        items: [
          { id: 1, name: "Zelda" },
          { id: 2, name: "Action" },
          { id: 3, name: "Mario" },
        ],
        selectedIds: [1], // selectedIds > 0 → section ouverte par défaut
      });

      const labels = screen.getAllByRole("checkbox").map((el) => el.props.accessibilityLabel);
      expect(labels).toEqual(["Action", "Mario", "Zelda"]);
    });
  });

  describe("pagination", () => {
    it("affiche seulement pageSize items par défaut (10 sur 12)", () => {
      renderSection({ items: ITEMS_12, selectedIds: [1] });
      // 10 checkboxes visibles, pas 12.
      expect(screen.getAllByRole("checkbox")).toHaveLength(10);
    });

    it("bouton 'Afficher plus' indique le compte restant (2)", () => {
      renderSection({ items: ITEMS_12, selectedIds: [1] });
      expect(screen.getByRole("button", { name: /afficher plus.*2/i })).toBeTruthy();
    });

    it("tap 'Afficher plus' révèle les items suivants (+pageSize)", () => {
      renderSection({ items: ITEMS_12, selectedIds: [1] });
      fireEvent.press(screen.getByRole("button", { name: /afficher plus/i }));
      // Maintenant les 12 checkboxes sont visibles.
      expect(screen.getAllByRole("checkbox")).toHaveLength(12);
    });

    it("bouton absent quand tous les items sont déjà affichés", () => {
      const ITEMS_5 = ITEMS_12.slice(0, 5);
      renderSection({ items: ITEMS_5, selectedIds: [1] });
      expect(screen.queryByRole("button", { name: /afficher plus/i })).toBeNull();
    });

    it("pageSize custom respecté", () => {
      renderSection({ items: ITEMS_12, selectedIds: [1], pageSize: 3 });
      expect(screen.getAllByRole("checkbox")).toHaveLength(3);
      // 12 - 3 = 9 restants
      expect(screen.getByRole("button", { name: /afficher plus.*9/i })).toBeTruthy();
    });
  });

  describe("recherche", () => {
    it("filtre case-insensitive sur le nom", () => {
      renderSection({
        items: [
          { id: 1, name: "Action" },
          { id: 2, name: "RPG" },
          { id: 3, name: "Aventure" },
        ],
        selectedIds: [1],
      });
      const searchInput = screen.getByLabelText("Chercher");
      fireEvent.changeText(searchInput, "rpg");
      // Seul "RPG" matche.
      expect(screen.getAllByRole("checkbox")).toHaveLength(1);
      expect(screen.getByRole("checkbox", { name: "RPG" })).toBeTruthy();
    });

    it("recherche bypass la pagination (tous les résultats filtrés affichés)", () => {
      renderSection({ items: ITEMS_12, selectedIds: [1] });
      // Avant recherche : 10 items (pagination par défaut).
      expect(screen.getAllByRole("checkbox")).toHaveLength(10);

      // Chercher 'a' — matche plusieurs items dont certains hors de la page 1.
      // L'important est qu'il n'y ait PAS de bouton "Afficher plus" et que
      // les résultats filtrés soient tous visibles.
      const searchInput = screen.getByLabelText("Chercher");
      fireEvent.changeText(searchInput, "a");
      // Bouton "Afficher plus" absent pendant la recherche.
      expect(screen.queryByRole("button", { name: /afficher plus/i })).toBeNull();
    });

    it("aucun résultat → texte 'Aucun résultat'", () => {
      renderSection({
        items: [
          { id: 1, name: "Action" },
          { id: 2, name: "RPG" },
        ],
        selectedIds: [1],
      });
      const searchInput = screen.getByLabelText("Chercher");
      fireEvent.changeText(searchInput, "zzz");
      expect(screen.getByText("Aucun résultat")).toBeTruthy();
      expect(screen.queryByRole("checkbox")).toBeNull();
    });

    it("bouton X efface la query et rétablit la liste complète", () => {
      renderSection({
        items: [
          { id: 1, name: "Action" },
          { id: 2, name: "RPG" },
        ],
        selectedIds: [1],
      });
      const searchInput = screen.getByLabelText("Chercher");
      fireEvent.changeText(searchInput, "rpg");
      expect(screen.getAllByRole("checkbox")).toHaveLength(1);

      // Le bouton X (Effacer la recherche) doit apparaître.
      fireEvent.press(screen.getByLabelText("Effacer la recherche"));
      // Liste complète restaurée.
      expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    });
  });

  describe("checked et toggle", () => {
    it("checked=true pour les ids dans selectedIds, false pour les autres", () => {
      renderSection({
        items: [
          { id: 1, name: "Action" },
          { id: 2, name: "RPG" },
          { id: 3, name: "Aventure" },
        ],
        selectedIds: [2],
      });
      const action = screen.getByRole("checkbox", { name: "Action" });
      const rpg = screen.getByRole("checkbox", { name: "RPG" });
      const aventure = screen.getByRole("checkbox", { name: "Aventure" });

      expect(action.props.accessibilityState?.checked).toBe(false);
      expect(rpg.props.accessibilityState?.checked).toBe(true);
      expect(aventure.props.accessibilityState?.checked).toBe(false);
    });

    it("tap sur une row → onToggle appelé avec l'id correspondant", () => {
      const { onToggle } = renderSection({
        items: [
          { id: 1, name: "Action" },
          { id: 2, name: "RPG" },
        ],
        selectedIds: [1],
      });
      fireEvent.press(screen.getByRole("checkbox", { name: "RPG" }));
      expect(onToggle).toHaveBeenCalledWith(2);
    });
  });
});
