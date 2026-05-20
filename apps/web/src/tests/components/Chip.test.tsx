/**
 * Tests Chip — variants polymorphes (Link vs button) + active/inactive + sizes.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Chip } from "@/components/Chip";
import { withQueryClientAndRouter } from "../utils";

describe("Chip — variants polymorphes", () => {
  it("to présent → render Link", () => {
    render(
      withQueryClientAndRouter(<Chip label="RPG" to="/genres/rpg" active />),
    );
    const link = screen.getByRole("link", { name: /rpg/i });
    expect(link.getAttribute("href")).toBe("/genres/rpg");
  });

  it("to absent → render button + onClick déclenché", () => {
    const onClick = vi.fn();
    render(<Chip label="Toggle" active={false} onClick={onClick} />);
    const btn = screen.getByRole("button", { name: /toggle/i });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalled();
  });

  it("active=true ajoute classes gradient", () => {
    render(<Chip label="X" active />);
    const btn = screen.getByRole("button");
    expect(btn.className).toContain("from-accent-from");
  });

  it("active=false ajoute classes hover bg-chip", () => {
    render(<Chip label="X" active={false} />);
    const btn = screen.getByRole("button");
    expect(btn.className).toContain("bg-bg-chip");
  });

  it("size 'sm' applique padding compact", () => {
    render(<Chip label="X" size="sm" />);
    const btn = screen.getByRole("button");
    expect(btn.className).toContain("px-2");
  });

  it("size 'md' default applique padding standard", () => {
    render(<Chip label="X" />);
    const btn = screen.getByRole("button");
    expect(btn.className).toContain("px-3");
  });

  it("trailing slot rendu après le label", () => {
    render(<Chip label="X" trailing={<span data-testid="trail">·</span>} />);
    expect(screen.getByTestId("trail")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Chip — base test from components.test.tsx (onClick + label)
// ---------------------------------------------------------------------------

describe("Chip", () => {
  it("affiche le label et déclenche onClick", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Chip label="Action" onClick={onClick} />);
    await user.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByText("Action")).toBeInTheDocument();
  });
});
