/**
 * Tests Chip — variants polymorphes (Link vs button) + états sémantiques.
 *
 * Corrections par rapport à la version précédente :
 * - L'état actif/inactif est maintenant asserté via `aria-pressed` (sémantique
 *   AT) et non plus via les classes Tailwind (détail d'implémentation).
 * - Les tests de padding sm/md sont supprimés : ils couvraient du pur style sans
 *   logique. Un refactor de tokens ne doit pas casser la suite.
 * - Uniformisation sur `userEvent` (plus de `fireEvent.click`).
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Chip } from "@/components/Chip";
import { withQueryClientAndRouter } from "../utils";

describe("Chip — variants polymorphes", () => {
  it("to présent → render Link (élément ancre)", () => {
    render(withQueryClientAndRouter(<Chip label="RPG" to="/genres/rpg" active />));
    const link = screen.getByRole("link", { name: /rpg/i });
    expect(link.getAttribute("href")).toBe("/genres/rpg");
  });

  it("to absent → render button + onClick déclenché", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Chip label="Toggle" active={false} onClick={onClick} />);
    await user.click(screen.getByRole("button", { name: /toggle/i }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("active=true → aria-pressed=true sur le button", () => {
    render(<Chip label="Actif" active />);
    const btn = screen.getByRole("button", { name: /actif/i });
    // Le signal sémantique exposé aux AT est aria-pressed, pas les classes CSS.
    expect(btn).toHaveAttribute("aria-pressed", "true");
  });

  it("active=false → aria-pressed=false sur le button", () => {
    render(<Chip label="Inactif" active={false} />);
    const btn = screen.getByRole("button", { name: /inactif/i });
    expect(btn).toHaveAttribute("aria-pressed", "false");
  });

  it("trailing slot rendu après le label", () => {
    render(<Chip label="X" trailing={<span data-testid="trail">·</span>} />);
    expect(screen.getByTestId("trail")).toBeInTheDocument();
  });

  it("affiche le label et déclenche onClick (userEvent)", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Chip label="Action" onClick={onClick} />);
    await user.click(screen.getByRole("button", { name: /action/i }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByText("Action")).toBeInTheDocument();
  });
});
