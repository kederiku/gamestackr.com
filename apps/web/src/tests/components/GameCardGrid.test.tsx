/**
 * Tests GameCardGrid — branches assets vide vs présents + méta année + chip category.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameCardGrid } from "@/components/GameCardGrid";
import { withQueryClientAndRouter } from "../utils";

describe("GameCardGrid — branches", () => {
  it("rend avec assets vide → PlaceholderImage", () => {
    render(withQueryClientAndRouter(<GameCardGrid slug="x" name="No Asset Game" assets={[]} />));
    // Nom apparait 2× (PlaceholderImage centre + label sous l'image).
    expect(screen.getAllByText("No Asset Game").length).toBeGreaterThan(0);
  });

  it("rend avec assets présent → GameImage avec src", () => {
    const assets = [
      { type: "LIBRARY", image: "https://cdn/lib.jpg", alt_text: null, variants: {} },
    ];
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardGrid slug="x" name="With Asset" assets={assets as never} />,
      ),
    );
    expect(container.querySelector('img[src="https://cdn/lib.jpg"]')).toBeTruthy();
  });

  it("affiche l'année en strip permanente sur le poster", () => {
    render(
      withQueryClientAndRouter(
        <GameCardGrid slug="hk" name="Hollow Knight" assets={[]} year={2017} />,
      ),
    );
    expect(screen.getByText("2017")).toBeInTheDocument();
  });

  it("n'affiche pas de strip année si year est null", () => {
    render(
      withQueryClientAndRouter(<GameCardGrid slug="x" name="No Year" assets={[]} year={null} />),
    );
    // Pas d'année rendue, mais on garde quand même le nom du jeu visible.
    expect(screen.queryByText(/^\d{4}$/)).toBeNull();
  });

  it("affiche le chip catégorie quand category ≠ MAIN_GAME", () => {
    render(
      withQueryClientAndRouter(
        <GameCardGrid slug="dlc" name="Some DLC" assets={[]} category="DLC" />,
      ),
    );
    expect(screen.getByText("DLC")).toBeInTheDocument();
  });

  it("affiche un libellé FR pour EXPANSION", () => {
    render(
      withQueryClientAndRouter(
        <GameCardGrid slug="exp" name="Some Expansion" assets={[]} category="EXPANSION" />,
      ),
    );
    expect(screen.getByText("Extension")).toBeInTheDocument();
  });

  it("ne rend aucun chip catégorie pour MAIN_GAME", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <GameCardGrid slug="g" name="Main Game" assets={[]} category="MAIN_GAME" />,
      ),
    );
    expect(container.querySelector('[data-kind="category"]')).toBeNull();
  });
});
