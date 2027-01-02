/**
 * Tests IndexLetterSection — header lettre + count, filtrage SEO-friendly
 * (section/li masqués via `hidden` plutôt que démontés). Rendue ici avec la
 * leaf card studios (`StudiosIndexListCard`) ; la variante franchises est
 * couverte dans tests/routes/franchises.test.tsx.
 */

import type { components } from "@gamestackr/api-types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { IndexLetterSection } from "@/components/taxonomy/IndexLetterSection";
import { buildFakeStudio, withQueryClientAndRouter } from "../../utils";

type Company = components["schemas"]["Company"];

function studio(id: number, name: string, slug: string): Company & { slug: string } {
  return buildFakeStudio({ id, name, slug }) as unknown as Company & { slug: string };
}

const NAUGHTY = studio(1, "Naughty Dog", "naughty-dog");
const NINTENDO = studio(2, "Nintendo", "nintendo");

const renderCard = (s: Company & { slug: string }) => <StudiosIndexListCard studio={s} />;

describe("IndexLetterSection", () => {
  it("rend la lettre, le compteur et une card par item", () => {
    render(
      withQueryClientAndRouter(
        <IndexLetterSection
          letter="N"
          items={[NAUGHTY, NINTENDO]}
          matchesSearch={() => true}
          hasSearch={false}
          countLabel="studio"
          renderCard={renderCard}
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
        <IndexLetterSection
          letter="N"
          items={[NAUGHTY, NINTENDO]}
          matchesSearch={(s) => s.slug === "nintendo"}
          hasSearch
          countLabel="studio"
          renderCard={renderCard}
        />,
      ),
    );
    // Le compteur reflète les matchs (1), pas le total.
    expect(screen.getByText("1 studio")).toBeInTheDocument();
    // Les deux liens restent dans le DOM ; le non-matché porte la classe `hidden`.
    const naughty = screen.getByText("Naughty Dog");
    const nintendo = screen.getByRole("link", { name: /Nintendo/ });
    expect(naughty.closest("li")).not.toBeVisible();
    expect(screen.queryByRole("link", { name: /Naughty Dog/ })).not.toBeInTheDocument();
    expect(nintendo).toBeVisible();
  });

  it("masque toute la section quand une recherche ne matche aucun item du groupe", () => {
    render(
      withQueryClientAndRouter(
        <IndexLetterSection
          letter="N"
          items={[NAUGHTY, NINTENDO]}
          matchesSearch={() => false}
          hasSearch
          countLabel="studio"
          renderCard={renderCard}
        />,
      ),
    );
    expect(screen.getByText("0 studio")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
