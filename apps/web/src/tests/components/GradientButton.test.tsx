/**
 * Tests GradientButton — label / loading / disabled / a11y du loading.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GradientButton } from "@/components/GradientButton";

describe("GradientButton", () => {
  it("affiche le label par défaut", () => {
    render(<GradientButton label="Se connecter" />);
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeInTheDocument();
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-busy");
  });

  it("loading : garde le nom accessible (label sr-only + aria-busy)", () => {
    render(<GradientButton label="Se connecter" loading />);
    const button = screen.getByRole("button", { name: "Se connecter" });
    expect(button).toHaveAttribute("aria-busy", "true");
    // Label visuellement masqué mais présent pour les lecteurs d'écran.
    expect(screen.getByText("Se connecter")).toHaveClass("sr-only");
  });

  it("loading : le spinner est décoratif (aria-hidden)", () => {
    const { container } = render(<GradientButton label="Se connecter" loading />);
    const spinner = container.querySelector(".animate-spin");
    expect(spinner).not.toBeNull();
    expect(spinner).toHaveAttribute("aria-hidden", "true");
  });

  it("est désactivé en loading", () => {
    render(<GradientButton label="Se connecter" loading />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
