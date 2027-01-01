/**
 * Tests PrimaryButton — label / loading / disabled / a11y du loading.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PrimaryButton } from "@/components/PrimaryButton";

describe("PrimaryButton", () => {
  it("affiche le label par défaut", () => {
    render(<PrimaryButton label="Se connecter" />);
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeInTheDocument();
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-busy");
  });

  it("conserve le libellé visible et accessible pendant l’envoi", () => {
    render(<PrimaryButton label="Se connecter" loading />);
    const button = screen.getByRole("button", { name: "Se connecter" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Se connecter")).not.toHaveClass("sr-only");
  });

  it("loading : le spinner est décoratif (aria-hidden)", () => {
    const { container } = render(<PrimaryButton label="Se connecter" loading />);
    const spinner = container.querySelector(".animate-spin");
    expect(spinner).not.toBeNull();
    expect(spinner).toHaveAttribute("aria-hidden", "true");
  });

  it("affiche l’action en cours sans changer son nom accessible", () => {
    render(<PrimaryButton label="Envoyer" loading loadingLabel="Envoi en cours…" />);
    expect(screen.getByRole("button", { name: "Envoyer" })).toHaveTextContent("Envoi en cours…");
  });

  it("est désactivé en loading", () => {
    render(<PrimaryButton label="Se connecter" loading />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
