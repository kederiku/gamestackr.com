/**
 * Tests StudioFamily — return null / parent seul / children seuls / both / "Afficher plus".
 */

// biome-ignore-all lint/correctness/noChildrenProp: `children` est un prop custom typé de StudioFamily (liste d'enfants studios), pas le slot JSX
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { StudioFamily } from "@/components/studio/StudioFamily";
import { withQueryClientAndRouter } from "../../utils";

describe("StudioFamily — variants branches", () => {
  it("ni parent ni children → return null", () => {
    const { container } = render(
      withQueryClientAndRouter(<StudioFamily parent={null} children={[]} />),
    );
    expect(container.firstChild).toBeNull();
  });

  it("parent seul → carte parent rendue", () => {
    render(
      withQueryClientAndRouter(
        <StudioFamily
          parent={{ id: 2, name: "Mother", slug: "mother", logo_url: null } as never}
          children={[]}
        />,
      ),
    );
    expect(screen.getByText("Mother")).toBeInTheDocument();
  });

  it("children seuls (sans parent) → grille enfants", () => {
    render(
      withQueryClientAndRouter(
        <StudioFamily
          parent={null}
          children={
            [
              { id: 2, name: "Child A", slug: "child-a", logo_url: null },
              { id: 3, name: "Child B", slug: "child-b", logo_url: null },
            ] as never
          }
        />,
      ),
    );
    expect(screen.getByText("Child A")).toBeInTheDocument();
    expect(screen.getByText("Child B")).toBeInTheDocument();
  });

  it("parent ET children → les deux blocks", () => {
    render(
      withQueryClientAndRouter(
        <StudioFamily
          parent={{ id: 2, name: "Top", slug: "top", logo_url: null } as never}
          children={[{ id: 3, name: "Bottom", slug: "bottom", logo_url: null }] as never}
        />,
      ),
    );
    expect(screen.getByText("Top")).toBeInTheDocument();
    expect(screen.getByText("Bottom")).toBeInTheDocument();
  });

  it("> 12 children → bouton 'Afficher' + 'restantes'", () => {
    const many = Array.from({ length: 18 }, (_, i) => ({
      id: i + 2,
      name: `Sub ${i}`,
      slug: `sub-${i}`,
      logo_url: null,
    }));
    render(withQueryClientAndRouter(<StudioFamily parent={null} children={many as never} />));
    expect(screen.getByRole("button", { name: /afficher/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// StudioFamily — branches rendering (from low-coverage-extras)
// ---------------------------------------------------------------------------

describe("StudioFamily — branches rendering", () => {
  it("ne rend rien si pas de parent ni de children", () => {
    const { container } = render(
      withQueryClientAndRouter(<StudioFamily parent={null} children={[]} />),
    );
    expect(container.firstChild).toBeNull();
  });

  it("rend la maison mère si parent présent", () => {
    const parent = {
      id: 1,
      name: "Embracer Group",
      slug: "embracer",
      logo_url: null,
      status: "ACTIVE" as const,
    };
    render(withQueryClientAndRouter(<StudioFamily parent={parent as never} children={[]} />));
    expect(screen.getByText(/maison mère/i)).toBeInTheDocument();
    expect(screen.getByText("Embracer Group")).toBeInTheDocument();
  });

  it("rend la liste des filiales avec count", () => {
    const children = Array.from({ length: 3 }, (_, i) => ({
      id: i + 10,
      name: `Studio ${i}`,
      slug: `studio-${i}`,
      logo_url: null,
      status: "ACTIVE" as const,
    }));
    render(withQueryClientAndRouter(<StudioFamily parent={null} children={children as never} />));
    expect(screen.getByText(/filiales/i)).toBeInTheDocument();
    expect(screen.getByText("(3)")).toBeInTheDocument();
    expect(screen.getByText("Studio 0")).toBeInTheDocument();
  });

  it("affiche 'Afficher les N restantes' au-delà de 12 filiales", async () => {
    const user = userEvent.setup();
    const children = Array.from({ length: 15 }, (_, i) => ({
      id: i + 10,
      name: `Studio ${i}`,
      slug: `studio-${i}`,
      logo_url: null,
      status: "ACTIVE" as const,
    }));
    render(withQueryClientAndRouter(<StudioFamily parent={null} children={children as never} />));
    // 12 visibles, 3 cachés derrière le bouton.
    const btn = screen.getByRole("button", { name: /afficher les 3 restantes/i });
    expect(btn).toBeInTheDocument();
    await user.click(btn);
    // Après click, les 3 restants sont visibles.
    expect(screen.getByText("Studio 14")).toBeInTheDocument();
  });
});
