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
    expect(screen.getByText("Aucun résultat")).toBeInTheDocument();
    expect(screen.getByText("Essayez autre chose")).toBeInTheDocument();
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
