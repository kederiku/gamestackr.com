/**
 * Tests du wordmark brand des pages auth.
 */

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { AuthWordmark } from "@/auth/AuthWordmark";

function renderWordmark(props: { showTagline?: boolean } = {}) {
  return render(
    <MemoryRouter>
      <AuthWordmark {...props} />
    </MemoryRouter>,
  );
}

describe("AuthWordmark", () => {
  it("rend un lien vers l'accueil avec aria-label", () => {
    renderWordmark();
    const link = screen.getByRole("link", { name: /gamestackr.*accueil/i });
    expect(link).toHaveAttribute("href", "/");
  });

  it("affiche le texte 'Game' et 'Stackr'", () => {
    renderWordmark();
    // Les deux spans sont dans le même lien — getByText cherche en substring.
    expect(screen.getByText("Game")).toBeInTheDocument();
    expect(screen.getByText("Stackr")).toBeInTheDocument();
  });

  it("n'affiche pas la tagline par défaut (showTagline=false)", () => {
    renderWordmark();
    expect(screen.queryByText(/tes jeux/i)).not.toBeInTheDocument();
  });

  it("affiche la tagline quand showTagline=true", () => {
    renderWordmark({ showTagline: true });
    expect(screen.getByText(/tes jeux, tes créateurs/i)).toBeInTheDocument();
  });
});
