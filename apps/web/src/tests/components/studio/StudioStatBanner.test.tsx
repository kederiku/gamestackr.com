/**
 * Tests StudioStatBanner — branches stats (zero, 1 stat, 4 stats, events undefined).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudioStatBanner } from "@/components/studio/StudioStatBanner";
import { buildFakeStudio } from "../../utils";

describe("StudioStatBanner — branches", () => {
  const buildDetail = (overrides: Record<string, unknown> = {}) =>
    ({
      ...buildFakeStudio(),
      developed_count: 0,
      published_count: 0,
      events: [],
      ...overrides,
    }) as never;

  it("tous les counts à 0 → return null", () => {
    const { container } = render(<StudioStatBanner company={buildDetail({ games_count: 0 })} />);
    expect(container.firstChild).toBeNull();
  });

  it("une statistique associe un seul libellé à sa valeur", () => {
    const { container } = render(<StudioStatBanner company={buildDetail({ games_count: 5 })} />);
    expect(container.querySelectorAll("dd")).toHaveLength(1);
    expect(screen.getByRole("term")).toHaveTextContent("Jeux");
    expect(screen.getByRole("definition")).toHaveTextContent("5");
  });

  it("accorde les informations d’un studio avec un seul jeu et un seul événement", () => {
    render(
      <StudioStatBanner
        company={buildDetail({
          games_count: 1,
          developed_count: 1,
          published_count: 1,
          events: [{ id: 1 }],
        })}
      />,
    );
    for (const label of ["Jeu", "Développé", "Édité", "Événement"]) {
      expect(screen.getByText(label)).toBeVisible();
    }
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
    render(<StudioStatBanner company={buildDetail({ games_count: 5, events: undefined })} />);
    expect(screen.queryByText(/événements/i)).not.toBeInTheDocument();
  });
});
