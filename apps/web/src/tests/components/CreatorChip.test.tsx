/**
 * Tests CreatorChip — avatar photo si URL, sinon initiale sur gradient
 * déterministe (creatorGradient), nom toujours affiché.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreatorChip } from "@/components/CreatorChip";
import { creatorGradient } from "@/lib/colors";

describe("CreatorChip", () => {
  it("rend l'avatar photo quand avatarUrl est fourni", () => {
    render(<CreatorChip name="Vykker" slug="vykker" avatarUrl="https://yt.example/avatar.jpg" />);
    const img = screen.getByRole("img", { name: "Vykker" });
    expect(img).toHaveAttribute("src", "https://yt.example/avatar.jpg");
    expect(screen.getByText("Vykker")).toBeInTheDocument();
  });

  it("sans avatar : initiale sur le gradient déterministe du slug", () => {
    const { container } = render(<CreatorChip name="Vykker" slug="vykker" avatarUrl={null} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    const fallback = container.querySelector("span[aria-hidden='true']");
    expect(fallback).toHaveTextContent("V");
    expect(fallback).toHaveStyle({ background: creatorGradient("vykker") });
    expect(screen.getByText("Vykker")).toBeInTheDocument();
  });

  it("sans slug ni avatar : fallback violet → rose", () => {
    const { container } = render(<CreatorChip name="Anonyme" avatarUrl="" />);
    const fallback = container.querySelector("span[aria-hidden='true']");
    expect(fallback).toHaveStyle({ background: "linear-gradient(135deg, #a855f7, #ec4899)" });
    expect(fallback).toHaveTextContent("A");
  });
});
