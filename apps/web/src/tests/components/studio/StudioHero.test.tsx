/**
 * Tests StudioHero — variants (country flag, dateRange, parent_relation switch,
 * logo placeholder, external link).
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudioHero } from "@/components/studio/StudioHero";
import { buildFakeStudio, withQueryClientAndRouter } from "../../utils";

describe("StudioHero — variants complets", () => {
  it("affiche le pays, son drapeau et les années d’activité", () => {
    const company = buildFakeStudio({
      name: "Defunct Studio",
      founded_year: 2010,
      closed_year: 2020,
      country: {
        id: 1,
        name: "France",
        slug: "fr",
        code: "FR",
        flag_url: "https://cdn/flag-fr.png",
      } as never,
      status: "CLOSED",
    });
    const { container } = render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/2010 – 2020/)).toBeInTheDocument();
    expect(screen.getByText(/france/i)).toBeInTheDocument();
    expect(container.querySelector('img[src="https://cdn/flag-fr.png"]')).toBeTruthy();
  });

  it("country sans flag → texte sans img", () => {
    const company = buildFakeStudio({
      country: {
        id: 1,
        name: "Japan",
        slug: "jp",
        code: "JP",
        flag_url: null,
      } as never,
      founded_year: null,
      closed_year: null,
      status: null,
    });
    const { container } = render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/japan/i)).toBeInTheDocument();
    expect(container.querySelector('img[width="20"]')).toBeNull();
  });

  it("founded seul (sans closed) → 'Depuis YYYY'", () => {
    const company = buildFakeStudio({
      founded_year: 2015,
      closed_year: null,
      country: null,
      status: null,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/depuis 2015/i)).toBeInTheDocument();
  });

  it("ne suggère pas qu’un studio fermé est encore actif quand sa date de fin manque", () => {
    const company = buildFakeStudio({ founded_year: 1997, status: "CLOSED" });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText("Fondé en 1997")).toBeVisible();
    expect(screen.queryByText(/depuis/i)).toBeNull();
  });

  it("affiche le total distinct et un raccourci vers l’histoire", () => {
    const company = buildFakeStudio({
      games_count: 21,
      developed_count: 21,
      published_count: 21,
      events: [{ id: 1 }, { id: 2 }],
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText("21 jeux")).toBeVisible();
    expect(screen.getByRole("link", { name: /Histoire.*2/ })).toHaveAttribute("href", "#histoire");
  });

  it("accorde le total et masque le lien sans événements", () => {
    render(withQueryClientAndRouter(<StudioHero company={buildFakeStudio()} />));
    expect(screen.getByText("1 jeu")).toBeVisible();
    expect(screen.queryByRole("link", { name: /Histoire/ })).toBeNull();
  });

  it("évite les compteurs vides", () => {
    const company = buildFakeStudio({ games_count: 0, events: undefined });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.queryByText(/0 jeu/)).toBeNull();
    expect(screen.queryByRole("link", { name: /Histoire/ })).toBeNull();
  });

  it("sans founded ni closed → pas de dateRange", () => {
    const company = buildFakeStudio({
      founded_year: null,
      closed_year: null,
      country: null,
      status: null,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.queryByText(/depuis/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/–/)).not.toBeInTheDocument();
  });

  it("parent_relation 'OWNED_BY' → label 'Propriété de'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "EA", slug: "ea" } as never,
      parent_relation: "OWNED_BY" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/propriété de/i)).toBeInTheDocument();
  });

  it("parent_relation 'SUBSIDIARY_OF' → label 'Filiale de'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "Sony", slug: "sony" } as never,
      parent_relation: "SUBSIDIARY_OF" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/filiale de/i)).toBeInTheDocument();
  });

  it("parent_relation 'ACQUIRED_BY' → label 'Racheté par'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "MS", slug: "ms" } as never,
      parent_relation: "ACQUIRED_BY" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/racheté par/i)).toBeInTheDocument();
  });

  it("parent_relation 'DIVISION_OF' → label 'Division de'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "Big Corp", slug: "big-corp" } as never,
      parent_relation: "DIVISION_OF" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/division de/i)).toBeInTheDocument();
  });

  it("parent_relation 'PUBLISHED_BY' → label 'Édité par'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "Pub", slug: "pub" } as never,
      parent_relation: "PUBLISHED_BY" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/édité par/i)).toBeInTheDocument();
  });

  it("parent_relation unknown → fallback 'Rattaché à'", () => {
    const company = buildFakeStudio({
      parent: { id: 2, name: "X", slug: "x" } as never,
      parent_relation: "WEIRD_RELATION" as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText(/rattaché à/i)).toBeInTheDocument();
  });

  it("officialLink présent → CTA 'Site officiel'", () => {
    const company = buildFakeStudio({
      external_links: [{ kind: "OFFICIAL" as never, url: "https://studio.com" }] as never,
    });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    const cta = screen.getByRole("link", { name: /site officiel/i });
    expect(cta.getAttribute("href")).toBe("https://studio.com");
    expect(cta.getAttribute("target")).toBe("_blank");
  });

  it("logo_url null → StudioLogoPlaceholder avec initiale", () => {
    const company = buildFakeStudio({ name: "Bethesda", logo_url: null });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText("B")).toBeInTheDocument();
  });

  it("logo_url null + nom commence par non-lettre → fallback '?'", () => {
    const company = buildFakeStudio({ name: "...", logo_url: null });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByText("?")).toBeInTheDocument();
  });

  it("remplace le logo indisponible par une initiale et conserve le nom complet", () => {
    const company = buildFakeStudio({ name: "Étoile", logo_url: "https://cdn/logo.png" });
    const { container } = render(withQueryClientAndRouter(<StudioHero company={company} />));
    const logo = container.querySelector("img");
    if (!logo) throw new Error("Logo manquant");
    fireEvent.error(logo);
    expect(logo).not.toBeInTheDocument();
    expect(screen.getByText("É")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Étoile", level: 1 })).toBeInTheDocument();
  });

  it("logo_url présent → img tag avec eager loading", () => {
    const company = buildFakeStudio({
      name: "Studio",
      logo_url: "https://cdn/logo.png",
    });
    const { container } = render(withQueryClientAndRouter(<StudioHero company={company} />));
    const img = container.querySelector('img[src="https://cdn/logo.png"]') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.getAttribute("loading")).toBe("eager");
  });

  it("rend le bouton 'Signaler une erreur' dans le hero (visible sans scroll)", () => {
    const company = buildFakeStudio({ name: "Test Studio" });
    render(withQueryClientAndRouter(<StudioHero company={company} />));
    expect(screen.getByRole("button", { name: /signaler une erreur/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// StudioHero — variantes display (from more-coverage)
// ---------------------------------------------------------------------------

describe("StudioHero — variantes display", () => {
  it("rend le nom + dates 'Depuis YYYY' si studio actif sans closed_year", () => {
    const company = {
      id: 1,
      name: "Team Cherry",
      slug: "team-cherry",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: 2014,
      closed_year: null,
      parent: null,
      parent_relation: null,
      external_links: [],
    };
    render(withQueryClientAndRouter(<StudioHero company={company as never} />));
    expect(screen.getByRole("heading", { name: /team cherry/i, level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/depuis 2014/i)).toBeInTheDocument();
  });

  it("rend 'YYYY – YYYY' si closed_year présent", () => {
    const company = {
      id: 1,
      name: "Closed Studio",
      slug: "closed",
      logo_url: null,
      country: null,
      status: "CLOSED",
      founded_year: 2000,
      closed_year: 2015,
      parent: null,
      parent_relation: null,
      external_links: [],
    };
    render(withQueryClientAndRouter(<StudioHero company={company as never} />));
    expect(screen.getByText(/2000 – 2015/)).toBeInTheDocument();
  });

  it("rend CTA 'Site officiel' si external_links contient OFFICIAL", () => {
    const company = {
      id: 1,
      name: "X",
      slug: "x",
      logo_url: null,
      country: null,
      status: "ACTIVE",
      founded_year: 2020,
      closed_year: null,
      parent: null,
      parent_relation: null,
      external_links: [{ id: 1, kind: "OFFICIAL", url: "https://example.com" }],
    };
    render(withQueryClientAndRouter(<StudioHero company={company as never} />));
    const link = screen.getByRole("link", { name: /site officiel/i });
    expect(link.getAttribute("href")).toBe("https://example.com");
  });
});
