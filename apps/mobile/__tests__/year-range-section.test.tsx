/**
 * Tests YearRangeSection — validation des inputs et commit au blur.
 *
 * Cas couverts :
 * (1) bounds absentes / min=max → rend null
 * (2) commit au blur : valeur hors bornes clampée (1900 → undefined car =lo, 3000 → undefined car =hi)
 * (3) min > max → swap silencieux
 * (4) chaîne vide ou non numérique → undefined
 * (5) fix stale-closure : modifier les deux inputs puis blur un seul → onChange reçoit les deux valeurs
 * (6) resynchronisation des inputs quand les props yearMin/yearMax changent de l'extérieur
 */

import { fireEvent, screen } from "@testing-library/react-native";
import { YearRangeSection } from "@/components/browse/sections/YearRangeSection";
import { renderWithProviders } from "./test-utils";

// ─── Mocks ───────────────────────────────────────────────────────────────────

// useColors : clés utilisées par YearRangeSection (bgChip, text, textDim).
jest.mock("@/lib/useThemeSync", () => ({
  useColors: () => ({
    bgChip: "#222",
    bgChipActive: "#333",
    text: "#fff",
    textDim: "#888",
    textMuted: "#666",
    accentTo: "#7c3aed",
  }),
}));

// expo-linear-gradient : non utilisé par YearRangeSection directement, mais
// importé transitivement via FilterSection → pas d'impact ici. Mock préventif.
jest.mock("expo-linear-gradient", () => {
  const { View } = require("react-native");
  return { LinearGradient: View };
});

// useGameYearRange : contrôlé par le test via mockBoundsData.
let mockBoundsData: { min: number | null; max: number | null } | undefined;
jest.mock("@/api/queries", () => ({
  api: {
    useGameYearRange: () => ({ data: mockBoundsData }),
  },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

function renderSection(props: { yearMin?: number; yearMax?: number; onChange?: jest.Mock } = {}) {
  const onChange = props.onChange ?? jest.fn();
  return {
    onChange,
    ...renderWithProviders(
      <YearRangeSection yearMin={props.yearMin} yearMax={props.yearMax} onChange={onChange} />,
    ),
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("YearRangeSection", () => {
  beforeEach(() => {
    // Bounds valides par défaut (1985–2024).
    mockBoundsData = { min: 1985, max: 2024 };
  });

  describe("rendu nul quand les bounds sont insuffisantes", () => {
    it("bounds undefined → rend null", () => {
      mockBoundsData = undefined;
      const { onChange } = renderSection();
      expect(screen.queryByLabelText("Année minimum")).toBeNull();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("bounds.min null → rend null", () => {
      mockBoundsData = { min: null, max: 2024 };
      renderSection();
      expect(screen.queryByLabelText("Année minimum")).toBeNull();
    });

    it("bounds.max null → rend null", () => {
      mockBoundsData = { min: 1985, max: null };
      renderSection();
      expect(screen.queryByLabelText("Année minimum")).toBeNull();
    });

    it("bounds.min === bounds.max → rend null", () => {
      mockBoundsData = { min: 2020, max: 2020 };
      renderSection();
      expect(screen.queryByLabelText("Année minimum")).toBeNull();
    });
  });

  describe("rendu nominal", () => {
    it("affiche les deux inputs quand les bounds sont valides (section ouverte via yearMin)", () => {
      // yearMin défini → isActive=true → FilterSection defaultOpen=true → inputs visibles.
      renderSection({ yearMin: 2000 });
      expect(screen.getByLabelText("Année minimum")).toBeTruthy();
      expect(screen.getByLabelText("Année maximum")).toBeTruthy();
    });

    it("pré-remplit les inputs à partir des props yearMin/yearMax", () => {
      renderSection({ yearMin: 2000, yearMax: 2020 });
      expect(screen.getByLabelText("Année minimum").props.value).toBe("2000");
      expect(screen.getByLabelText("Année maximum").props.value).toBe("2020");
    });
  });

  describe("commit au blur — clampage", () => {
    it("valeur en dessous du lo (1900 < 1985) → clampée à lo → émet min:undefined (lo = plein catalogue)", () => {
      // Passer yearMin pour que isActive=true → section ouverte par défaut.
      const { onChange } = renderSection({ yearMin: 2000 });
      const minInput = screen.getByLabelText("Année minimum");
      fireEvent.changeText(minInput, "1900");
      fireEvent(minInput, "blur");
      // 1900 clamped to 1985 (=lo) → normalised to undefined
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ min: undefined }));
    });

    it("valeur au dessus du hi (3000 > 2024) → clampée à hi → émet max:undefined (hi = plein catalogue)", () => {
      const { onChange } = renderSection({ yearMax: 2020 });
      const maxInput = screen.getByLabelText("Année maximum");
      fireEvent.changeText(maxInput, "3000");
      fireEvent(maxInput, "blur");
      // 3000 clamped to 2024 (=hi) → normalised to undefined
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ max: undefined }));
    });

    it("valeur dans les bornes (2000) → émise telle quelle", () => {
      const { onChange } = renderSection({ yearMin: 1990 });
      const minInput = screen.getByLabelText("Année minimum");
      fireEvent.changeText(minInput, "2000");
      fireEvent(minInput, "blur");
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ min: 2000 }));
    });
  });

  describe("chaîne vide ou non numérique", () => {
    it("input vide → émet undefined pour la valeur correspondante", () => {
      const { onChange } = renderSection({ yearMin: 2000 });
      const minInput = screen.getByLabelText("Année minimum");
      fireEvent.changeText(minInput, "");
      fireEvent(minInput, "blur");
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ min: undefined }));
    });

    it("input non numérique (abc) → émet undefined", () => {
      const { onChange } = renderSection({ yearMin: 2000 });
      const minInput = screen.getByLabelText("Année minimum");
      fireEvent.changeText(minInput, "abc");
      fireEvent(minInput, "blur");
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ min: undefined }));
    });
  });

  describe("swap silencieux quand min > max", () => {
    it("[2020, 2010] → onChange reçoit {min:2010, max:2020}", () => {
      const { onChange } = renderSection({ yearMin: 2000 });
      const minInput = screen.getByLabelText("Année minimum");
      const maxInput = screen.getByLabelText("Année maximum");
      fireEvent.changeText(minInput, "2020");
      fireEvent.changeText(maxInput, "2010");
      fireEvent(minInput, "blur");
      expect(onChange).toHaveBeenCalledWith({ min: 2010, max: 2020 });
    });
  });

  describe("fix stale-closure (refs miroir)", () => {
    it("modifier les deux inputs puis blur un seul → onChange reçoit les deux valeurs à jour", () => {
      // Tester que le commit lit bien la ref et non la closure périmée.
      // On change min ET max, puis on blur uniquement min.
      // yearMin défini → section ouverte par défaut.
      const { onChange } = renderSection({ yearMin: 2000 });
      const minInput = screen.getByLabelText("Année minimum");
      const maxInput = screen.getByLabelText("Année maximum");

      fireEvent.changeText(minInput, "2005");
      fireEvent.changeText(maxInput, "2015");
      // Blur uniquement min — sans les refs, maxStr serait vide (closure initiale).
      fireEvent(minInput, "blur");

      expect(onChange).toHaveBeenCalledWith({ min: 2005, max: 2015 });
    });
  });

  describe("resynchronisation quand les props changent de l'extérieur", () => {
    it("rerender avec nouveaux yearMin/yearMax → inputs mis à jour", () => {
      const { rerender } = renderSection({ yearMin: 2000, yearMax: 2010 });
      expect(screen.getByLabelText("Année minimum").props.value).toBe("2000");
      expect(screen.getByLabelText("Année maximum").props.value).toBe("2010");

      // Simule le retrait de la pill Année depuis le parent.
      rerender(<YearRangeSection yearMin={undefined} yearMax={undefined} onChange={jest.fn()} />);
      expect(screen.getByLabelText("Année minimum").props.value).toBe("");
      expect(screen.getByLabelText("Année maximum").props.value).toBe("");
    });
  });
});
