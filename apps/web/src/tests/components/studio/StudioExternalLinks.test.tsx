/**
 * Tests StudioExternalLinks — empty + labels FR (Wikipédia, Twitter / X, …).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudioExternalLinks } from "@/components/studio/StudioExternalLinks";

describe("StudioExternalLinks", () => {
  it("ne rend rien si zéro liens", () => {
    const { container } = render(<StudioExternalLinks links={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("rend la liste de liens avec labels FR", () => {
    const links = [
      { id: 1, kind: "WIKIPEDIA", url: "https://wiki.example.com" },
      { id: 2, kind: "TWITTER", url: "https://twitter.com/example" },
    ];
    render(<StudioExternalLinks links={links as never} />);
    expect(screen.getByText("Wikipédia")).toBeInTheDocument();
    expect(screen.getByText("Twitter / X")).toBeInTheDocument();
  });
});
