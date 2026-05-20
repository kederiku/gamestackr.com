/**
 * Tests Footer — brand + liens nav + catégories + copyright.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/Footer";
import { withQueryClientAndRouter } from "../utils";

describe("Footer", () => {
  it("rend le brand + liens nav + catégories + copyright", () => {
    render(withQueryClientAndRouter(<Footer />));
    // Le wordmark "Game" + "Stackr" est split en 2 spans (gradient sur Stackr)
    // → on cherche les morceaux séparés via getAllByText.
    expect(screen.getAllByText("Game").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /accueil/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /catalogue/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^genres$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /franchises/i })).toBeInTheDocument();
    expect(screen.getByText(/© \d{4} GameStackr/i)).toBeInTheDocument();
  });
});
