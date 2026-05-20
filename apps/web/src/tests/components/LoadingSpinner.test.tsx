/**
 * Tests LoadingSpinner — role status / label / size variants / fullHeight.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoadingSpinner } from "@/components/LoadingSpinner";

describe("LoadingSpinner", () => {
  it("rend avec un role status et un aria-label par défaut", () => {
    render(<LoadingSpinner />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Chargement");
  });

  it("respecte un label custom", () => {
    render(<LoadingSpinner label="Recherche en cours" />);
    expect(screen.getByLabelText("Recherche en cours")).toBeInTheDocument();
  });

  it("applique la classe size selon la prop", () => {
    const { rerender } = render(<LoadingSpinner size="sm" />);
    expect(screen.getByRole("status")).toHaveClass("size-6");
    rerender(<LoadingSpinner size="md" />);
    expect(screen.getByRole("status")).toHaveClass("size-8");
    rerender(<LoadingSpinner size="lg" />);
    expect(screen.getByRole("status")).toHaveClass("size-10");
  });

  it("centre verticalement en fullHeight", () => {
    const { container } = render(<LoadingSpinner fullHeight />);
    expect(container.firstChild).toHaveClass("min-h-[60vh]");
  });
});
