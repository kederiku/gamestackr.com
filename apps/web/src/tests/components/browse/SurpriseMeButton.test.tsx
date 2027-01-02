import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SurpriseMeButton } from "@/components/browse/SurpriseMeButton";
import { buildFakeGame, renderRoute } from "../../utils";

function renderButton(games: ReturnType<typeof buildFakeGame>[]) {
  const { router } = renderRoute([
    { path: "/", element: <SurpriseMeButton games={games} /> },
    { path: "/games/:slug", element: <div>Fiche du jeu</div> },
  ]);
  const button = screen.getByRole("button", { name: /surprends-moi|découvrir un jeu/i });
  return { button, router };
}

afterEach(() => vi.restoreAllMocks());

describe("SurpriseMeButton", () => {
  it("conserve le libellé visible au début du nom accessible", () => {
    const { button } = renderButton([buildFakeGame()]);
    expect(button).toHaveAccessibleName(/^Surprends-moi.*jeu au hasard/);
  });

  it("désactive le bouton quand la liste est vide", () => {
    expect(renderButton([]).button).toBeDisabled();
  });

  it("reste sur place après un clic sur le bouton désactivé", async () => {
    const user = userEvent.setup();
    const { button, router } = renderButton([]);
    await user.click(button);
    expect(router.state.location.pathname).toBe("/");
  });

  it("ouvre la fiche du jeu tiré au sort parmi les jeux fournis", async () => {
    const user = userEvent.setup();
    const { button, router } = renderButton([
      buildFakeGame({ slug: "hollow-knight" }),
      buildFakeGame({ id: 2, slug: "celeste" }),
    ]);
    vi.spyOn(Math, "random").mockReturnValue(0);
    await user.click(button);
    expect(await screen.findByText("Fiche du jeu")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/games/hollow-knight");
  });

  it("reste sur place si le jeu choisi n'a pas de slug", async () => {
    const user = userEvent.setup();
    const { button, router } = renderButton([buildFakeGame({ slug: undefined })]);
    await user.click(button);
    expect(router.state.location.pathname).toBe("/");
  });
});
