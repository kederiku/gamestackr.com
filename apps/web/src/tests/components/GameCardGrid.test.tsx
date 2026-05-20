/**
 * Tests GameCardGrid — branches assets vide (PlaceholderImage) vs assets présents.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameCardGrid } from "@/components/GameCardGrid";
import { withQueryClientAndRouter } from "../utils";

describe("GameCardGrid — branches", () => {
  it("rend avec assets vide → PlaceholderImage", () => {
    render(
      withQueryClientAndRouter(
        <GameCardGrid slug="x" name="No Asset Game" assets={[]} />,
      ),
    );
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
});
