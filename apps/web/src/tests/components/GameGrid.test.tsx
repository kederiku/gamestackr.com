/**
 * Tests GameGrid (D4) — wrapper de layout partagé : applique les classes de
 * grille responsive + merge `className` + rend ses enfants.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GAME_GRID_CLASSES, GameGrid } from "@/components/GameGrid";

describe("GameGrid", () => {
  it("applique la chaîne de classes responsive partagée", () => {
    render(
      <GameGrid>
        <div data-testid="child" />
      </GameGrid>,
    );
    const child = screen.getByTestId("child");
    const grid = child.parentElement;
    // Tous les tokens de breakpoint sont présents (2 → 7 colonnes).
    for (const token of GAME_GRID_CLASSES.split(" ")) {
      expect(grid?.className).toContain(token);
    }
  });

  it("merge la prop className additionnelle", () => {
    render(
      <GameGrid className="mt-8">
        <div data-testid="child" />
      </GameGrid>,
    );
    expect(screen.getByTestId("child").parentElement?.className).toContain("mt-8");
  });

  it("rend tous ses enfants", () => {
    render(
      <GameGrid>
        <div data-testid="a" />
        <div data-testid="b" />
      </GameGrid>,
    );
    expect(screen.getByTestId("a")).toBeInTheDocument();
    expect(screen.getByTestId("b")).toBeInTheDocument();
  });
});
