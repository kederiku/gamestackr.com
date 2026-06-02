/**
 * Tests StudiosIndexLetterSection — header lettre + count, filtrage SEO-friendly
 * (section/li masqués via `hidden` plutôt que démontés). Miroir du test couvrant
 * FranchisesIndexLetterSection.
 */

import type { components } from "@gamestackr/api-types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudiosIndexLetterSection } from "@/components/studio/StudiosIndexLetterSection";
import { buildFakeStudio, withQueryClientAndRouter } from "../../utils";

type Company = components["schemas"]["Company"];

function studio(id: number, name: string, slug: string): Company & { slug: string } {
  return buildFakeStudio({ id, name, slug }) as unknown as Company & { slug: string };
}

const NAUGHTY = studio(1, "Naughty Dog", "naughty-dog");
const NINTENDO = studio(2, "Nintendo", "nintendo");

describe("StudiosIndexLetterSection", () => {
  it("rend la lettre, le compteur et une card par studio", () => {
    render(
      withQueryClientAndRouter(
        <StudiosIndexLetterSection
          letter="N"
          studios={[NAUGHTY, NINTENDO]}
          matchesSearch={() => true}
          hasSearch={false}
        />,
      ),
    );
    expect(screen.getByRole("heading", { name: /N/ })).toBeInTheDocument();
    expect(screen.getByText("2 studios")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Naughty Dog/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Nintendo/ })).toBeInTheDocument();
  });

  it("masque les <li> non-matchés mais les garde dans le DOM (SEO)", () => {
    render(
      withQueryClientAndRouter(
        <StudiosIndexLetterSection
          letter="N"
          studios={[NAUGHTY, NINTENDO]}
          matchesSearch={(s) => s.slug === "nintendo"}
          hasSearch
        />,
      ),
    );
    // Le compteur reflète les matchs (1), pas le total.
    expect(screen.getByText("1 studio")).toBeInTheDocument();
    // Les deux liens restent dans le DOM ; le non-matché porte la classe `hidden`.
    const naughty = screen.getByRole("link", { name: /Naughty Dog/ });
    const nintendo = screen.getByRole("link", { name: /Nintendo/ });
    expect(naughty.closest("li")).toHaveClass("hidden");
    expect(nintendo.closest("li")).not.toHaveClass("hidden");
  });

  it("masque toute la section quand une recherche ne matche aucun studio du groupe", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <StudiosIndexLetterSection
          letter="N"
          studios={[NAUGHTY, NINTENDO]}
          matchesSearch={() => false}
          hasSearch
        />,
      ),
    );
    expect(screen.getByText("0 studio")).toBeInTheDocument();
    // Le wrapper de section porte `hidden`.
    expect(container.querySelector("[id]")).toHaveClass("hidden");
  });
});
