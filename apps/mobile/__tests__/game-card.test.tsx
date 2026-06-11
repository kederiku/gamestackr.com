/**
 * Tests GameCard / GameCardGrid (mobile) — métadonnées année + catégorie
 * (parité avec les cards web) et prefetch de la fiche jeu au pressIn
 * (équivalent tactile du hover/focus web).
 *
 * `@/api/queries` est mocké : on vérifie le contrat du composant (appel de
 * `usePrefetchGame` avec le slug), pas la mécanique React Query elle-même.
 */

import { fireEvent, render, screen } from "@testing-library/react-native";
import { GameCard } from "@/components/GameCard";
import { GameCardGrid } from "@/components/GameCardGrid";
import { mockRouter } from "./test-utils";

const mockPrefetch = jest.fn();
jest.mock("@/api/queries", () => ({
  api: { usePrefetchGame: () => mockPrefetch },
}));

describe("GameCard — métadonnées", () => {
  beforeEach(() => mockPrefetch.mockClear());

  it("affiche l'année quand `year` est fourni", () => {
    render(<GameCard slug="hades" name="Hades" year={2018} />);
    expect(screen.getByText("2018")).toBeTruthy();
  });

  it("n'affiche pas de strip année sans `year`", () => {
    render(<GameCard slug="hades" name="Hades" />);
    expect(screen.queryByText(/^\d{4}$/)).toBeNull();
  });

  it("affiche le chip catégorie pour un REMAKE", () => {
    render(<GameCard slug="re2" name="Resident Evil 2" category="REMAKE" />);
    expect(screen.getByText("Remake")).toBeTruthy();
  });

  it("n'affiche pas de chip pour MAIN_GAME (omis de CATEGORY_LABELS)", () => {
    render(<GameCard slug="hades" name="Hades" category="MAIN_GAME" year={2018} />);
    expect(screen.queryByText(/Remake|DLC|Extension|Collection/)).toBeNull();
    // L'année reste affichée indépendamment du chip.
    expect(screen.getByText("2018")).toBeTruthy();
  });

  it("n'affiche pas de chip sans `category`", () => {
    render(<GameCard slug="hades" name="Hades" />);
    expect(screen.queryByText(/Remake|DLC|Extension|Collection/)).toBeNull();
  });
});

describe("GameCard — prefetch & navigation", () => {
  beforeEach(() => mockPrefetch.mockClear());

  it("prefetch la fiche jeu au pressIn (équivalent tactile du hover web)", () => {
    render(<GameCard slug="hades" name="Hades" />);
    fireEvent(screen.getByRole("button", { name: "Ouvrir Hades" }), "pressIn");
    expect(mockPrefetch).toHaveBeenCalledWith("hades");
  });

  it("ne prefetch pas au simple rendu", () => {
    render(<GameCard slug="hades" name="Hades" />);
    expect(mockPrefetch).not.toHaveBeenCalled();
  });

  it("navigue vers la fiche au press", () => {
    render(<GameCard slug="hades" name="Hades" />);
    fireEvent.press(screen.getByRole("button", { name: "Ouvrir Hades" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/games/hades");
  });
});

describe("GameCardGrid — passthrough des métadonnées", () => {
  it("transmet année + catégorie au GameCard sous-jacent", () => {
    render(
      <GameCardGrid slug="re2" name="Resident Evil 2" year={2019} category="REMAKE" width={160} />,
    );
    expect(screen.getByText("2019")).toBeTruthy();
    expect(screen.getByText("Remake")).toBeTruthy();
  });
});
