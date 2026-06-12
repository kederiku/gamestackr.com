/**
 * Tests SurpriseMeButton (browse mobile) — pick aléatoire parmi les jeux
 * chargés + navigation vers la fiche, disabled quand le pool est vide.
 *
 * Le mock expo-router global (jest.setup.ts) fournit les spies de
 * navigation via test-utils (mockRouter).
 */

import type { components } from "@gamestackr/api-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SurpriseMeButton } from "@/components/browse/SurpriseMeButton";
import { mockRouter } from "./test-utils";

type Game = components["schemas"]["Game"];

const A11Y_LABEL = "Découvrir un jeu au hasard parmi les résultats";

function makeGame(id: number, slug: string): Game {
  return { id, name: slug, slug, assets: [] } as unknown as Game;
}

describe("SurpriseMeButton", () => {
  it("press avec un seul jeu → navigue vers sa fiche", () => {
    render(<SurpriseMeButton games={[makeGame(1, "hades")]} />);
    fireEvent.press(screen.getByLabelText(A11Y_LABEL));
    expect(mockRouter.push).toHaveBeenCalledWith("/games/hades");
  });

  it("press avec plusieurs jeux → pick aléatoire dans le pool chargé", () => {
    const games = [makeGame(1, "hades"), makeGame(2, "celeste"), makeGame(3, "tunic")];
    // Math.random déterministe : 0.99 * 3 → index 2 (dernier du pool).
    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.99);
    render(<SurpriseMeButton games={games} />);
    fireEvent.press(screen.getByLabelText(A11Y_LABEL));
    expect(mockRouter.push).toHaveBeenCalledWith("/games/tunic");
    randomSpy.mockRestore();
  });

  it("pool vide → bouton disabled, aucune navigation", () => {
    render(<SurpriseMeButton games={[]} />);
    const button = screen.getByLabelText(A11Y_LABEL);
    expect(button.props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(button);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("jeu sans slug → pas de crash, pas de navigation", () => {
    const noSlug = { id: 1, name: "Broken", assets: [] } as unknown as Game;
    render(<SurpriseMeButton games={[noSlug]} />);
    fireEvent.press(screen.getByLabelText(A11Y_LABEL));
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
