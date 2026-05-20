/**
 * Dernières micro-branches : Breadcrumbs empty + middle-item-no-path,
 * Chip variants active/inactive et button vs link.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Chip } from "@/components/Chip";
import { withQueryClientAndRouter } from "./utils";

describe("Breadcrumbs — branches edges", () => {
  it("items=[] → return null", () => {
    const { container } = render(
      withQueryClientAndRouter(<Breadcrumbs items={[]} />),
    );
    expect(container.firstChild).toBeNull();
  });

  it("item milieu sans path → texte sans link", () => {
    render(
      withQueryClientAndRouter(
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: "Middle" }, // pas de path
            { name: "Current", path: "/here" },
          ]}
        />,
      ),
    );
    // "Middle" rendu comme span, pas comme link
    const middle = screen.getByText("Middle");
    expect(middle.tagName.toLowerCase()).toBe("span");
  });

  it("dernier item porte aria-current='page'", () => {
    render(
      withQueryClientAndRouter(
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Last" }]} />,
      ),
    );
    const last = screen.getByText("Last");
    expect(last.getAttribute("aria-current")).toBe("page");
  });

  it("1er item path '/' rend l'icône House", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Next", path: "/x" }]} />,
      ),
    );
    expect(container.querySelector("svg.lucide-house")).toBeTruthy();
  });
});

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
