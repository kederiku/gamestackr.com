/**
 * Tests du fond décoratif AuthBackdrop.
 */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthBackdrop } from "@/auth/AuthBackdrop";

describe("AuthBackdrop", () => {
  it("est aria-hidden (invisible pour les AT)", () => {
    const { container } = render(<AuthBackdrop />);
    const root = container.firstElementChild;
    expect(root).toHaveAttribute("aria-hidden", "true");
  });

  it("a pointer-events-none pour ne pas intercepter les clics", () => {
    const { container } = render(<AuthBackdrop />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toMatch(/pointer-events-none/);
  });

  it("rend deux halos (deux divs enfants)", () => {
    const { container } = render(<AuthBackdrop />);
    const root = container.firstElementChild as HTMLElement;
    // Le wrapper contient exactement 2 divs (halo tl + halo br).
    expect(root.querySelectorAll("div")).toHaveLength(2);
  });
});
