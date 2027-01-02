/**
 * Tests BackToTop — visibilité au scroll + click scroll-to-top.
 *
 * Depuis le passage en transition CSS pure (sans framer-motion), le bouton
 * reste monté en permanence : « invisible » = hors de l'arbre d'accessibilité
 * (`aria-hidden` + `tabIndex=-1`) + non cliquable (`pointer-events-none`).
 * Les queries ByRole excluent les éléments aria-hidden → le contrat testé
 * reste le même : aucun bouton atteignable sous le seuil de scroll.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTop } from "@/components/BackToTop";

/** Simule un scroll vertical (jsdom ne scrolle pas vraiment). */
const scrollWindowTo = (y: number) => {
  Object.defineProperty(window, "scrollY", { value: y, writable: true });
  window.dispatchEvent(new Event("scroll"));
};

describe("BackToTop", () => {
  beforeEach(() => {
    // `scrollY` persiste entre les tests (defineProperty sur window) — on
    // repart toujours d'un viewport en haut de page.
    Object.defineProperty(window, "scrollY", { value: 0, writable: true });
  });

  it("n'est pas accessible tant que scroll < seuil (aria-hidden + non focusable)", () => {
    render(<BackToTop />);
    expect(screen.queryByRole("button", { name: /retour en haut/i })).not.toBeInTheDocument();
    // Le bouton est monté (transition CSS) mais hors arbre a11y, hors tab
    // order et non cliquable. Pas de `name` dans la query : l'accessible name
    // d'un élément aria-hidden est vide par spec (accname), on vérifie
    // l'aria-label séparément.
    const hidden = screen.getByRole("button", { hidden: true });
    expect(hidden).toHaveAttribute("aria-label", "Retour en haut");
    expect(hidden).toHaveAttribute("aria-hidden", "true");
    expect(hidden).toHaveAttribute("tabindex", "-1");
    expect(hidden.className).toContain("pointer-events-none");
  });

  it("apparaît au scroll > seuil et scroll-to-top au click", async () => {
    const user = userEvent.setup();
    render(<BackToTop />);
    scrollWindowTo(1000);
    const btn = await screen.findByRole("button", { name: /retour en haut/i });
    expect(btn).toHaveAttribute("tabindex", "0");
    // window.scrollTo n'est pas implémenté dans jsdom, on mock.
    const scrollSpy = vi.fn();
    window.scrollTo = scrollSpy as unknown as typeof window.scrollTo;
    await user.click(btn);
    expect(scrollSpy).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("rend le focus au contenu avant de disparaître", async () => {
    const user = userEvent.setup();
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(
      <main id="contenu" tabIndex={-1}>
        <BackToTop />
      </main>,
    );
    scrollWindowTo(1000);
    const button = await screen.findByRole("button", { name: /retour en haut/i });
    button.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
    scroll.mockRestore();
  });

  it("redevient inaccessible quand on remonte sous le seuil", async () => {
    render(<BackToTop />);
    scrollWindowTo(1000);
    await screen.findByRole("button", { name: /retour en haut/i });
    scrollWindowTo(0);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /retour en haut/i })).not.toBeInTheDocument(),
    );
  });

  it("respecte prefers-reduced-motion (transition neutralisée en CSS)", async () => {
    // Le reduced-motion est délégué au CSS (`motion-reduce:transition-none`),
    // plus de useReducedMotion JS — garde-fou de non-régression : la classe
    // doit rester posée et le bouton apparaître normalement.
    render(<BackToTop />);
    scrollWindowTo(1000);
    const btn = await screen.findByRole("button", { name: /retour en haut/i });
    expect(btn.className).toContain("motion-reduce:transition-none");
  });
});
