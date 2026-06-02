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

  it("expose les liens légaux vers leurs routes (RGPD/LCEN)", () => {
    render(withQueryClientAndRouter(<Footer />));
    expect(screen.getByRole("link", { name: /confidentialité/i })).toHaveAttribute(
      "href",
      "/confidentialite",
    );
    expect(screen.getByRole("link", { name: /mentions légales/i })).toHaveAttribute(
      "href",
      "/mentions-legales",
    );
    expect(screen.getByRole("link", { name: /^cgu$/i })).toHaveAttribute("href", "/cgu");
    expect(screen.getByRole("link", { name: /cookies/i })).toHaveAttribute("href", "/cookies");
  });

  it("ne contient plus d'ancres mortes #about-*", () => {
    const { container } = render(withQueryClientAndRouter(<Footer />));
    expect(container.querySelector('a[href^="#about"]')).toBeNull();
  });
});
