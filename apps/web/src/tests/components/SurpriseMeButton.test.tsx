/**
 * Tests P2 du `SurpriseMeButton` — edge cases pool vide + nav aléatoire.
 *
 * Le bouton pick un jeu random parmi `games` chargés. Cas critiques :
 * games=[] (pool vide → button disabled, no crash) et navigate appelé
 * avec le slug d'un jeu valide.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SurpriseMeButton } from "@/components/browse/SurpriseMeButton";
import { withQueryClientAndRouter } from "../utils";

// Mock useNavigate pour capturer l'appel sans déclencher de navigation
// (qui hit le bug rr7+jsdom AbortSignal).
const navigateMock = vi.fn();
vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

beforeEach(() => {
  navigateMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SurpriseMeButton — edge cases (P2)", () => {
  it("disabled quand games=[] (pas de pool pour random)", () => {
    render(withQueryClientAndRouter(<SurpriseMeButton games={[]} />));
    const btn = screen.getByRole("button", { name: /surprends-moi|découvrir un jeu/i });
    expect(btn).toBeDisabled();
  });

  it("click avec games=[] ne crash pas (le disabled empêche le call)", async () => {
    const user = userEvent.setup();
    render(withQueryClientAndRouter(<SurpriseMeButton games={[]} />));
    const btn = screen.getByRole("button", { name: /surprends-moi|découvrir un jeu/i });
    // userEvent.click respecte disabled (no-op).
    await user.click(btn);
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("click avec games non vide → navigate vers /games/<slug>", async () => {
    const user = userEvent.setup();
    // Mock Math.random pour un test déterministe : pick le premier (index 0).
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    const games = [
      { id: 1, slug: "hollow-knight", name: "Hollow Knight" },
      { id: 2, slug: "celeste", name: "Celeste" },
    ];
    render(withQueryClientAndRouter(<SurpriseMeButton games={games as never} />));

    await user.click(
      screen.getByRole("button", { name: /surprends-moi|découvrir un jeu/i }),
    );

    expect(navigateMock).toHaveBeenCalledWith("/games/hollow-knight");
    randomSpy.mockRestore();
  });

  it("ne navigate pas si le random pick a un slug undefined", async () => {
    const user = userEvent.setup();
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);
    // Jeu sans slug (cas dégénéré, ne devrait pas arriver mais le code gère).
    const games = [{ id: 1, name: "Sans slug" }];
    render(withQueryClientAndRouter(<SurpriseMeButton games={games as never} />));

    await user.click(
      screen.getByRole("button", { name: /surprends-moi|découvrir un jeu/i }),
    );
    expect(navigateMock).not.toHaveBeenCalled();
    randomSpy.mockRestore();
  });
});
