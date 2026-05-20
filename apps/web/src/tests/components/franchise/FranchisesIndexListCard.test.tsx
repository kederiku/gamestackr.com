/**
 * Tests FranchisesIndexListCard — formatYearRange branches + pluralisation.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FranchisesIndexListCard } from "@/components/franchise/FranchisesIndexListCard";
import { withQueryClientAndRouter } from "../../utils";

describe("FranchisesIndexListCard — yearRange branches", () => {
  const base = { id: 1, name: "Mario", slug: "mario", games_count: 50 };

  it("first==last → année unique", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard
          franchise={
            { ...base, first_release_year: 1985, last_release_year: 1985 } as never
          }
        />,
      ),
    );
    expect(screen.getByText("1985")).toBeInTheDocument();
  });

  it("first != last → range '1985 → 2020'", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard
          franchise={
            { ...base, first_release_year: 1985, last_release_year: 2020 } as never
          }
        />,
      ),
    );
    expect(screen.getByText(/1985.*2020/)).toBeInTheDocument();
  });

  it("first seul → string(first)", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard
          franchise={
            { ...base, first_release_year: 1985, last_release_year: null } as never
          }
        />,
      ),
    );
    expect(screen.getByText("1985")).toBeInTheDocument();
  });

  it("last seul → string(last)", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard
          franchise={
            { ...base, first_release_year: null, last_release_year: 2020 } as never
          }
        />,
      ),
    );
    expect(screen.getByText("2020")).toBeInTheDocument();
  });

  it("both null → pas de year range", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard
          franchise={
            { ...base, first_release_year: null, last_release_year: null } as never
          }
        />,
      ),
    );
    // Pas de "→" (range absent), juste "50 jeux"
    expect(container.textContent).not.toMatch(/→/);
    expect(screen.getByText(/50 jeux/i)).toBeInTheDocument();
  });

  it("games_count=1 → singulier 'jeu'", () => {
    render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard
          franchise={
            {
              ...base,
              games_count: 1,
              first_release_year: 2020,
              last_release_year: 2020,
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText(/1 jeu\b/i)).toBeInTheDocument();
  });

  it("games_count=0 → pas de count rendu", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <FranchisesIndexListCard
          franchise={
            {
              ...base,
              games_count: 0,
              first_release_year: 2020,
              last_release_year: 2020,
            } as never
          }
        />,
      ),
    );
    expect(container.textContent).not.toMatch(/jeu/);
  });
});
