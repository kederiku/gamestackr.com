/**
 * Tests GradientButton — label / loading / disabled.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GradientButton } from "@/components/GradientButton";

describe("GradientButton", () => {
  it("affiche le label par défaut", () => {
    render(<GradientButton label="Se connecter" />);
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeInTheDocument();
  });

  it("masque le label en loading", () => {
    render(<GradientButton label="Se connecter" loading />);
    expect(screen.queryByText("Se connecter")).not.toBeInTheDocument();
  });

  it("est désactivé en loading", () => {
    render(<GradientButton label="Se connecter" loading />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
