/**
 * Tests StudiosIndexListCard — branches (logo, country flag, founded, status).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudiosIndexListCard } from "@/components/studio/StudiosIndexListCard";
import { withQueryClientAndRouter } from "../../utils";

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

  it("ne répète pas la lettre du groupe sans logo", () => {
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
    expect(screen.queryByText("A")).toBeNull();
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
// StudiosIndexListCard — variantes (logo, country flag, founded, status)
// ---------------------------------------------------------------------------

describe("StudiosIndexListCard — variantes", () => {
  it("conserve le nom complet sans logo", () => {
    const studio = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: null,
      games_count: 0,
    };
    render(withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />));
    expect(screen.getByRole("link", { name: "Team Cherry" })).toBeInTheDocument();
    expect(screen.queryByText("T")).toBeNull();
  });

  it("rend l'image du logo quand présent", () => {
    const studio = {
      id: 1,
      name: "Naughty Dog",
      slug: "nd",
      logo_url: "https://cdn/nd.png",
      country: null,
      status: "ACTIVE",
      founded_year: null,
      games_count: 0,
    };
    const { container } = render(
      withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />),
    );
    expect(container.querySelector('img[src="https://cdn/nd.png"]')).toBeTruthy();
  });

  it("rend le flag pays + founded_year + games_count", () => {
    const studio = {
      id: 1,
      name: "Studio",
      slug: "s",
      logo_url: null,
      country: { name: "France", code: "FR", flag_url: "https://flag.fr" },
      status: "ACTIVE",
      founded_year: 1998,
      games_count: 10,
    };
    render(withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />));
    expect(screen.getByText("1998")).toBeInTheDocument();
    expect(screen.getByText("10 jeux")).toBeInTheDocument();
  });

  it("badge status visible si non-ACTIVE", () => {
    const studio = {
      id: 1,
      name: "X",
      slug: "x",
      logo_url: null,
      country: null,
      status: "CLOSED",
      founded_year: null,
      games_count: 0,
    };
    render(withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />));
    expect(screen.getByText(/fermé/i)).toBeInTheDocument();
  });

  it("badge status absent si ACTIVE", () => {
    const studio = {
      id: 1,
      name: "X",
      slug: "x",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: null,
      games_count: 0,
    };
    render(withQueryClientAndRouter(<StudiosIndexListCard studio={studio as never} />));
    expect(screen.queryByText(/actif/i)).not.toBeInTheDocument();
  });
});
