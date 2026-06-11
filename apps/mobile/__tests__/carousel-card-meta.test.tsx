/**
 * Tests Carousel — câblage des métadonnées (année + catégorie) du `Game` reçu
 * de l'API vers les GameCard rendues. Complète carousel-prefetch.test.tsx (qui
 * stub GameCard) : ici on rend les vraies cards pour vérifier le passthrough.
 */

import type { components } from "@gamestackr/api-types";
import { render, screen } from "@testing-library/react-native";
import { Carousel } from "@/components/Carousel";

type Game = components["schemas"]["Game"];

// GameCard appelle api.usePrefetchGame() au rendu — stub suffisant ici.
const mockPrefetch = jest.fn();
jest.mock("@/api/queries", () => ({
  api: { usePrefetchGame: () => mockPrefetch },
}));

function makeGame(overrides: Partial<Game> & { id: number; name: string; slug: string }): Game {
  return { assets: [], ...overrides } as unknown as Game;
}

describe("Carousel — métadonnées des cards", () => {
  it("transmet first_release_year et category aux GameCard", () => {
    render(
      <Carousel
        games={[
          makeGame({
            id: 1,
            name: "Resident Evil 2",
            slug: "resident-evil-2",
            first_release_year: 2019,
            category: "REMAKE",
          }),
        ]}
      />,
    );
    expect(screen.getByText("2019")).toBeTruthy();
    expect(screen.getByText("Remake")).toBeTruthy();
  });

  it("ne rend pas de chip catégorie pour un MAIN_GAME", () => {
    render(
      <Carousel
        games={[
          makeGame({
            id: 2,
            name: "Hades",
            slug: "hades",
            first_release_year: 2018,
            category: "MAIN_GAME",
          }),
        ]}
      />,
    );
    expect(screen.getByText("2018")).toBeTruthy();
    expect(screen.queryByText(/Remake|DLC|Extension|Collection/)).toBeNull();
  });
});
