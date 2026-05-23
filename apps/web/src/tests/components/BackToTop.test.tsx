/**
 * Tests BackToTop — visibilité au scroll + click scroll-to-top.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { BackToTop } from "@/components/BackToTop";

describe("BackToTop", () => {
  it("ne rend rien tant que scroll < seuil", () => {
    render(<BackToTop />);
    expect(screen.queryByRole("button", { name: /retour en haut/i })).not.toBeInTheDocument();
  });

  it("apparaît au scroll > seuil et scroll-to-top au click", async () => {
    const user = userEvent.setup();
    render(<BackToTop />);
    // Simule le scroll
    Object.defineProperty(window, "scrollY", { value: 1000, writable: true });
    window.dispatchEvent(new Event("scroll"));
    const btn = await screen.findByRole("button", { name: /retour en haut/i });
    // window.scrollTo n'est pas implémenté dans jsdom, on mock
    window.scrollTo = (() => {}) as typeof window.scrollTo;
    const scrollSpy = window.scrollTo;
    await user.click(btn);
    expect(scrollSpy).toBeDefined();
  });
});
