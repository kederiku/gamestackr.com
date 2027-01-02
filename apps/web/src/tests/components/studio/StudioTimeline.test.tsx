/**
 * Tests StudioTimeline — branches events (related_company, logo_history,
 * fallback kind, scroll threshold).
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudioTimeline } from "@/components/studio/StudioTimeline";
import { withQueryClientAndRouter } from "../../utils";

describe("StudioTimeline — branches events", () => {
  it("event avec related_company affiche le lien", () => {
    const events = [
      {
        id: 1,
        year: 2014,
        kind: "ACQUIRED",
        title: "Acquisition",
        description: "Racheté",
        related_company: { id: 2, name: "Big Group", slug: "big" },
        logo_history: null,
      },
    ];
    render(withQueryClientAndRouter(<StudioTimeline events={events as never} />));
    expect(screen.getByRole("link", { name: /big group/i })).toBeInTheDocument();
  });

  it("event avec logo_history affiche thumbnail logo", () => {
    const events = [
      {
        id: 1,
        year: 2015,
        kind: "LOGO_CHANGED",
        title: "Nouveau logo",
        description: "",
        related_company: null,
        logo_history: { image_url: "https://cdn/logo.png" },
      },
    ];
    const { container } = render(
      withQueryClientAndRouter(<StudioTimeline events={events as never} />),
    );
    const img = container.querySelector('img[src="https://cdn/logo.png"]');
    expect(img).toBeTruthy();
  });

  it("event avec kind non mappé tombe sur la valeur brute", () => {
    const events = [
      {
        id: 1,
        year: 2020,
        kind: "UNKNOWN_KIND",
        title: "Truc inconnu",
        description: "",
        related_company: null,
        logo_history: null,
      },
    ];
    render(withQueryClientAndRouter(<StudioTimeline events={events as never} />));
    // KIND_LABELS["UNKNOWN_KIND"] inexistant → fallback sur event.kind.
    expect(screen.getByText("UNKNOWN_KIND")).toBeInTheDocument();
  });

  it("au-delà de TIMELINE_SCROLL_THRESHOLD (20) → mode scroll interne", () => {
    const events = Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      year: 2000 + i,
      kind: "OTHER",
      title: `Event ${i}`,
      description: "",
      related_company: null,
      logo_history: null,
    }));
    const { container } = render(
      withQueryClientAndRouter(<StudioTimeline events={events as never} />),
    );
    const scrollable = screen.getByRole("region", { name: "Événements du studio" });
    expect(scrollable).toHaveAttribute("tabindex", "0");
    expect(container.querySelector("#histoire")).toHaveAttribute("tabindex", "-1");
  });
});

// ---------------------------------------------------------------------------
// StudioTimeline — base (de quick-coverage)
// ---------------------------------------------------------------------------

describe("StudioTimeline", () => {
  it("ne rend rien si zéro events", () => {
    const { container } = render(<StudioTimeline events={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("conserve les dates sans répéter un libellé générique ou déjà inclus dans le titre", () => {
    const event = {
      id: 2,
      year: 1983,
      kind: "OTHER",
      title: "Sortie de la Famicom",
      description: "",
      related_company: null,
      logo_history: null,
    } as const;
    render(
      <StudioTimeline
        events={[
          { ...event, id: 1, kind: "FOUNDED", year: 1889, title: "Fondation à Kyoto" },
          event,
        ]}
      />,
    );
    expect(screen.getByText("1983")).toBeVisible();
    expect(screen.getByRole("heading", { name: event.title })).toBeVisible();
    expect(screen.queryByText("Événement")).toBeNull();
    expect(screen.queryByText("Fondation")).toBeNull();
  });

  it("rend les events avec année + kind + titre", () => {
    const events = [
      {
        id: 1,
        year: 2014,
        kind: "FOUNDED",
        title: "Création du studio",
        description: "Trois amis lancent Team Cherry.",
        related_company: null,
        logo_history: null,
      },
    ];
    render(withQueryClientAndRouter(<StudioTimeline events={events as never} />));
    expect(screen.getByText(/2014/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /création du studio/i })).toBeInTheDocument();
  });
});
