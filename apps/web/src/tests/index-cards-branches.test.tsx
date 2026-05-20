/**
 * Tests des branches restantes : index cards (Studios + Franchises) +
 * StudioStatBanner + SearchBar + MobileBottomBar variants.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchBar } from "@/components/SearchBar";
import { FranchisesIndexListCard } from "@/components/franchise/FranchisesIndexListCard";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { StudioStatBanner } from "@/components/studio/StudioStatBanner";
import { buildFakeStudio, withQueryClientAndRouter } from "./utils";

// ---------------------------------------------------------------------------
// StudiosIndexListCard — variants
// ---------------------------------------------------------------------------

describe("StudiosIndexListCard — branches", () => {
  it("logo_url présent → img tag", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <StudiosIndexListCard
          studio={
            {
              id: 1,
              name: "Bethesda",
              slug: "bethesda",
              logo_url: "https://cdn/logo.png",
              country: null,
              founded_year: null,
              status: "ACTIVE",
              games_count: 0,
            } as never
          }
        />,
      ),
    );
    expect(container.querySelector('img[src="https://cdn/logo.png"]')).toBeTruthy();
  });

  it("logo_url null → initiale", () => {
    render(
      withQueryClientAndRouter(
        <StudiosIndexListCard
          studio={
            {
              id: 1,
              name: "atlus",
              slug: "atlus",
              logo_url: null,
              country: null,
              founded_year: null,
              status: "ACTIVE",
              games_count: 0,
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("country.flag_url + founded + games > 1 → flag + year + 'jeux'", () => {
    const { container } = render(
      withQueryClientAndRouter(
        <StudiosIndexListCard
          studio={
            {
              id: 1,
              name: "Sq Enix",
              slug: "sq",
              logo_url: null,
              country: { name: "Japon", flag_url: "https://cdn/jp.png" },
              founded_year: 1986,
              status: "ACTIVE",
              games_count: 200,
            } as never
          }
        />,
      ),
    );
    expect(container.querySelector('img[src="https://cdn/jp.png"]')).toBeTruthy();
    expect(screen.getByText("1986")).toBeInTheDocument();
    expect(screen.getByText(/200 jeux/i)).toBeInTheDocument();
  });

  it("country sans flag + founded_year null + games_count=1 → 'jeu' singulier", () => {
    render(
      withQueryClientAndRouter(
        <StudiosIndexListCard
          studio={
            {
              id: 1,
              name: "Solo",
              slug: "solo",
              logo_url: null,
              country: { name: "FR", flag_url: null },
              founded_year: null,
              status: "ACTIVE",
              games_count: 1,
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText(/1 jeu\b/i)).toBeInTheDocument();
  });

  it("status CLOSED → StudioStatusBadge rendu", () => {
    render(
      withQueryClientAndRouter(
        <StudiosIndexListCard
          studio={
            {
              id: 1,
              name: "Defunct",
              slug: "defunct",
              logo_url: null,
              country: null,
              founded_year: null,
              status: "CLOSED",
              games_count: 0,
            } as never
          }
        />,
      ),
    );
    expect(screen.getByText(/fermé/i)).toBeInTheDocument();
  });

  it("status ACTIVE → pas de badge", () => {
    render(
      withQueryClientAndRouter(
        <StudiosIndexListCard
          studio={
            {
              id: 1,
              name: "Active",
              slug: "active",
              logo_url: null,
              country: null,
              founded_year: null,
              status: "ACTIVE",
              games_count: 0,
            } as never
          }
        />,
      ),
    );
    expect(screen.queryByText(/actif/i)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// FranchisesIndexListCard — formatYearRange branches
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// StudioStatBanner — toutes les branches stats
// ---------------------------------------------------------------------------

describe("StudioStatBanner — branches", () => {
  const buildDetail = (overrides: Record<string, unknown> = {}) => ({
    ...buildFakeStudio(),
    developed_count: 0,
    published_count: 0,
    events: [],
    ...overrides,
  }) as never;

  it("tous les counts à 0 → return null", () => {
    const { container } = render(
      <StudioStatBanner company={buildDetail({ games_count: 0 })} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("1 seule stat → 2 dd (sr-only + visible)", () => {
    const { container } = render(
      <StudioStatBanner company={buildDetail({ games_count: 5 })} />,
    );
    expect(container.querySelectorAll("dd").length).toBe(2);
  });

  it("tous les counts > 0 → 4 stats rendues", () => {
    render(
      <StudioStatBanner
        company={buildDetail({
          games_count: 47,
          developed_count: 30,
          published_count: 12,
          events: [{ id: 1 }, { id: 2 }, { id: 3 }],
        })}
      />,
    );
    expect(screen.getByText("47")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("events undefined → events count = 0 (filtré)", () => {
    render(
      <StudioStatBanner
        company={buildDetail({ games_count: 5, events: undefined })}
      />,
    );
    expect(screen.queryByText(/events/i)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// SearchBar — Enter + Escape branches
// ---------------------------------------------------------------------------

describe("SearchBar — keyboard branches", () => {
  it("Enter blur le champ", async () => {
    const user = userEvent.setup();
    render(<SearchBar value="hello" onChange={() => {}} />);
    const input = screen.getByRole("searchbox") as HTMLInputElement;
    input.focus();
    expect(document.activeElement).toBe(input);
    await user.keyboard("{Enter}");
    expect(document.activeElement).not.toBe(input);
  });

  it("Escape vide la value via onChange('')", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="hello" onChange={onChange} />);
    const input = screen.getByRole("searchbox");
    input.focus();
    await user.keyboard("{Escape}");
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("autre touche → ni Enter ni Escape", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="x" onChange={onChange} />);
    const input = screen.getByRole("searchbox");
    input.focus();
    await user.keyboard("a");
    expect(onChange).toHaveBeenCalledWith("xa");
  });

  it("click clear (X) → onChange('')", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="text" onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: /effacer/i }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("value vide → bouton X masqué", () => {
    render(<SearchBar value="" onChange={() => {}} />);
    expect(screen.queryByRole("button", { name: /effacer/i })).not.toBeInTheDocument();
  });

  it("placeholder custom → aria-label = placeholder", () => {
    render(<SearchBar value="" onChange={() => {}} placeholder="Chercher un jeu" />);
    expect(screen.getByLabelText("Chercher un jeu")).toBeInTheDocument();
  });
});
