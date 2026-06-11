/**
 * Tests PlatformCheckboxSection — groupage, tri, toggle.
 *
 * Cas couverts :
 * (1) plateformes vides ou undefined → rend null
 * (2) groupage par manufacturer.id ; plateformes sans manufacturer → bucket "Autre" EN DERNIER
 * (3) groupes triés alphabétiquement par label de constructeur
 * (4) dans chaque groupe : tri release_year DESC, années null en dernier,
 *     égalité départagée par nom (localeCompare)
 * (5) tap → onToggle appelé avec l'id correct
 */

import type { Platform } from "@gamestackr/api-client";
import { fireEvent, screen } from "@testing-library/react-native";
import { PlatformCheckboxSection } from "@/components/browse/sections/PlatformCheckboxSection";
import { renderWithProviders } from "./test-utils";

// ─── Mocks ───────────────────────────────────────────────────────────────────

// useColors : clés consommées par PlatformCheckboxSection + CheckboxRow + FilterSection.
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

// api.usePlatforms : contrôlé via mockPlatformData.
let mockPlatformData: Platform[] | undefined;
jest.mock("@/api/queries", () => ({
  api: {
    usePlatforms: () => ({ data: mockPlatformData }),
  },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Construit un objet Platform minimal conforme au type OpenAPI. */
function makePlatform(
  id: number,
  name: string,
  opts: {
    manufacturerId?: number;
    manufacturerName?: string;
    releaseYear?: number | null;
  } = {},
): Platform {
  return {
    id,
    name,
    manufacturer:
      opts.manufacturerId !== undefined
        ? { id: opts.manufacturerId, name: opts.manufacturerName ?? "Constructeur", logo_url: null }
        : null,
    release_year: opts.releaseYear !== undefined ? opts.releaseYear : null,
  };
}

function renderSection(props: { selectedIds?: number[]; onToggle?: jest.Mock } = {}) {
  const onToggle = props.onToggle ?? jest.fn();
  return {
    onToggle,
    ...renderWithProviders(
      <PlatformCheckboxSection selectedIds={props.selectedIds ?? []} onToggle={onToggle} />,
    ),
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("PlatformCheckboxSection", () => {
  describe("données vides → rend null", () => {
    it("usePlatforms retourne undefined → rien rendu", () => {
      mockPlatformData = undefined;
      renderSection({ selectedIds: [1] });
      // La section FilterSection expose un bouton avec son titre.
      expect(screen.queryByRole("button", { name: /plateforme/i })).toBeNull();
    });

    it("usePlatforms retourne un tableau vide → rien rendu", () => {
      mockPlatformData = [];
      renderSection({ selectedIds: [1] });
      expect(screen.queryByRole("button", { name: /plateforme/i })).toBeNull();
    });
  });

  describe("groupage et ordre des groupes", () => {
    beforeEach(() => {
      // Nintendo (id=1), Sony (id=2), une plateforme sans manufacturer ("Autre").
      mockPlatformData = [
        makePlatform(10, "Switch", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2017,
        }),
        makePlatform(20, "PS5", { manufacturerId: 2, manufacturerName: "Sony", releaseYear: 2020 }),
        makePlatform(30, "PC", { releaseYear: null }), // pas de manufacturer → "Autre"
      ];
    });

    it("section ouverte par défaut quand selectedIds non vide", () => {
      renderSection({ selectedIds: [10] });
      // Les checkboxes ne sont visibles que si la section est ouverte.
      expect(screen.getAllByRole("checkbox")).toHaveLength(3);
    });

    it("'Autre' apparaît EN DERNIER, après les groupes alphabétiques", () => {
      renderSection({ selectedIds: [10] });
      // L'ordre attendu des labels de groupe est : Nintendo, Sony, Autre.
      const groupHeaders = screen.getAllByText(/Nintendo|Sony|Autre/);
      const labels = groupHeaders.map((el) => el.props.children as string);
      const nintendoIdx = labels.indexOf("Nintendo");
      const sonyIdx = labels.indexOf("Sony");
      const autreIdx = labels.indexOf("Autre");
      expect(nintendoIdx).toBeLessThan(autreIdx);
      expect(sonyIdx).toBeLessThan(autreIdx);
    });

    it("groupes triés alphabétiquement (Nintendo avant Sony)", () => {
      renderSection({ selectedIds: [10] });
      const groupHeaders = screen.getAllByText(/Nintendo|Sony|Autre/);
      const labels = groupHeaders
        .map((el) => el.props.children as string)
        .filter((l) => l !== "Autre");
      // Premier groupe trouvé dans le DOM est Nintendo (N < S).
      expect(labels[0]).toBe("Nintendo");
      expect(labels[1]).toBe("Sony");
    });
  });

  describe("tri intra-groupe", () => {
    it("release_year DESC : plus récent en premier", () => {
      mockPlatformData = [
        makePlatform(10, "Switch", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2017,
        }),
        makePlatform(11, "3DS", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2011,
        }),
        makePlatform(12, "Switch OLED", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2021,
        }),
      ];
      renderSection({ selectedIds: [10] });
      const checkboxes = screen.getAllByRole("checkbox");
      const names = checkboxes.map((el) => el.props.accessibilityLabel as string);
      // Ordre attendu : Switch OLED (2021), Switch (2017), 3DS (2011)
      expect(names).toEqual(["Switch OLED", "Switch", "3DS"]);
    });

    it("release_year null en dernier dans le groupe", () => {
      mockPlatformData = [
        makePlatform(10, "Switch", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2017,
        }),
        makePlatform(11, "Virtual Boy", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: null,
        }),
        makePlatform(12, "NES", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 1983,
        }),
      ];
      renderSection({ selectedIds: [10] });
      const checkboxes = screen.getAllByRole("checkbox");
      const names = checkboxes.map((el) => el.props.accessibilityLabel as string);
      // Ordre attendu : Switch (2017), NES (1983), Virtual Boy (null)
      expect(names).toEqual(["Switch", "NES", "Virtual Boy"]);
    });

    it("même release_year → départagé par nom alpha (localeCompare)", () => {
      mockPlatformData = [
        makePlatform(10, "Switch Lite", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2019,
        }),
        makePlatform(11, "Switch", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2019,
        }),
      ];
      renderSection({ selectedIds: [10] });
      const checkboxes = screen.getAllByRole("checkbox");
      const names = checkboxes.map((el) => el.props.accessibilityLabel as string);
      // "Switch" < "Switch Lite" alphabétiquement
      expect(names).toEqual(["Switch", "Switch Lite"]);
    });
  });

  describe("toggle", () => {
    it("tap sur une checkbox → onToggle appelé avec l'id correspondant", () => {
      mockPlatformData = [
        makePlatform(10, "Switch", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2017,
        }),
        makePlatform(20, "PS5", { manufacturerId: 2, manufacturerName: "Sony", releaseYear: 2020 }),
      ];
      const { onToggle } = renderSection({ selectedIds: [10] });
      fireEvent.press(screen.getByRole("checkbox", { name: "PS5" }));
      expect(onToggle).toHaveBeenCalledWith(20);
    });

    it("checked=true pour les ids dans selectedIds", () => {
      mockPlatformData = [
        makePlatform(10, "Switch", {
          manufacturerId: 1,
          manufacturerName: "Nintendo",
          releaseYear: 2017,
        }),
        makePlatform(20, "PS5", { manufacturerId: 2, manufacturerName: "Sony", releaseYear: 2020 }),
      ];
      renderSection({ selectedIds: [20] });
      const switchBox = screen.getByRole("checkbox", { name: "Switch" });
      const ps5Box = screen.getByRole("checkbox", { name: "PS5" });
      expect(switchBox.props.accessibilityState?.checked).toBe(false);
      expect(ps5Box.props.accessibilityState?.checked).toBe(true);
    });
  });
});
