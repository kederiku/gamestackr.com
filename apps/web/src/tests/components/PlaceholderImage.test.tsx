/**
 * Tests PlaceholderImage — affichage du nom du jeu.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlaceholderImage } from "@/components/PlaceholderImage";

describe("PlaceholderImage", () => {
  it("affiche le nom du jeu", () => {
    render(<PlaceholderImage slug="the-witcher-3" name="The Witcher 3" />);
    expect(screen.getByText("The Witcher 3")).toBeInTheDocument();
  });
});
