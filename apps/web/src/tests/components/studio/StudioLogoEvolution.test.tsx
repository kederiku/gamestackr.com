/**
 * Tests StudioLogoEvolution — frise des logos (history + current + variants from/to).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudioLogoEvolution } from "@/components/studio/StudioLogoEvolution";

describe("StudioLogoEvolution", () => {
  it("ne rend rien si pas de logo_history ni logo_url courant", () => {
    const company = { logo_url: null, logo_history: [] };
    const { container } = render(<StudioLogoEvolution company={company as never} />);
    expect(container.firstChild).toBeNull();
  });

  it("rend le logo courant si logo_url présent", () => {
    const company = {
      logo_url: "https://example.com/logo.png",
      logo_history: [],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByRole("heading", { name: /évolution du logo/i })).toBeInTheDocument();
    expect(screen.getByText(/^Actuel$/)).toBeInTheDocument();
  });

  it("rend la frise complète avec history + logo courant", () => {
    const company = {
      logo_url: "https://example.com/current.png",
      logo_history: [
        {
          id: 1,
          image_url: "https://example.com/old.png",
          valid_from_year: 1990,
          valid_to_year: 2000,
          comment: "Ancien logo",
        },
      ],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByText("1990–2000")).toBeInTheDocument();
    expect(screen.getByText("Actuel")).toBeInTheDocument();
    // Count h2 (1 history + 1 current = 2).
    expect(screen.getByText("(2)")).toBeInTheDocument();
  });

  it("rend 'Depuis 1990' quand seul from est présent", () => {
    const company = {
      logo_url: null,
      logo_history: [
        {
          id: 1,
          image_url: "https://example.com/old.png",
          valid_from_year: 1990,
          valid_to_year: null,
          comment: "",
        },
      ],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByText("Depuis 1990")).toBeInTheDocument();
  });

  it("rend 'Avant 2000' quand seul to est présent", () => {
    const company = {
      logo_url: null,
      logo_history: [
        {
          id: 1,
          image_url: "https://example.com/old.png",
          valid_from_year: null,
          valid_to_year: 2000,
          comment: "",
        },
      ],
    };
    render(<StudioLogoEvolution company={company as never} />);
    expect(screen.getByText("Avant 2000")).toBeInTheDocument();
  });
});
