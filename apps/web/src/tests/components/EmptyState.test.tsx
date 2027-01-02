/**
 * Tests EmptyState — titre/description + fullHeight + action.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchX } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { EmptyState } from "@/components/EmptyState";

describe("EmptyState", () => {
  it("affiche le titre et la description", () => {
    render(<EmptyState icon={SearchX} title="Aucun résultat" description="Essayez autre chose" />);
    expect(screen.getByRole("heading", { name: "Aucun résultat", level: 2 })).toBeVisible();
    expect(screen.getByText("Essayez autre chose")).toBeInTheDocument();
  });

  it("annonce un état vide sans alerte et donne un titre aux pages autonomes", () => {
    render(<EmptyState icon={SearchX} title="Rien à voir" fullHeight />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Rien à voir");
    expect(screen.getByRole("status")).toHaveTextContent("Rien à voir");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("distingue une erreur du résultat vide", () => {
    render(<EmptyState tone="error" icon={SearchX} title="Indisponible" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Indisponible");
  });

  it("ajoute la classe min-h en mode fullHeight", () => {
    const { container } = render(<EmptyState icon={SearchX} title="Vide" fullHeight />);
    // Le wrapper extérieur du composant doit porter min-h-[60vh].
    expect(container.firstChild).toHaveClass("min-h-[60vh]");
  });

  it("rend l'action quand fournie", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState
        icon={SearchX}
        title="Vide"
        action={
          <button type="button" onClick={onAction}>
            Réessayer
          </button>
        }
      />,
    );
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onAction).toHaveBeenCalledOnce();
  });
});
