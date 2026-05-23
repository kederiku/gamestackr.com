/**
 * Tests Breadcrumbs — branches edges (empty, middle no path, aria-current, House icon).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { withQueryClientAndRouter } from "../utils";

describe("Breadcrumbs — branches edges", () => {
  it("items=[] → return null", () => {
    const { container } = render(withQueryClientAndRouter(<Breadcrumbs items={[]} />));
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
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: "Next", path: "/x" },
          ]}
        />,
      ),
    );
    expect(container.querySelector("svg.lucide-house")).toBeTruthy();
  });
});
