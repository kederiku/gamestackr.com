/**
 * Tests pour `SectionVersions` + `DensityToggle` interne.
 * Cible 53% branches / 28% fonctions avant.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SectionVersions } from "@/components/game-detail/SectionVersions";
import { withQueryClientAndRouter } from "./utils";

const DENSITY_KEY = "gamestackr.game-detail.versions-density";

const buildGame = (releases: unknown[] = []) =>
  ({
    id: 1,
    name: "Hollow Knight",
    releases,
  }) as never;

const buildRelease = (overrides: Record<string, unknown> = {}) =>
  ({
    id: Math.random(),
    edition: null,
    status: "RELEASED",
    release_date: "2017-02-24",
    is_worldwide: true,
    countries: [],
    matching_group: null,
    barcode: null,
    covers: [],
    platform: { id: 1, name: "PC", abbreviation: "PC" },
    ...overrides,
  });

describe("SectionVersions", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it("affiche message si zéro release", () => {
    render(withQueryClientAndRouter(<SectionVersions game={buildGame([])} />));
    expect(screen.getByText(/aucune version référencée/i)).toBeInTheDocument();
  });

  it("rend les groupes par plateforme avec compteur d'éditions", () => {
    const releases = [
      buildRelease({ id: 1, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
      buildRelease({ id: 2, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
      buildRelease({ id: 3, platform: { id: 2, name: "PS4", abbreviation: "PS4" } }),
    ];
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    // 2 éditions sur PC + 1 édition sur PS4 (textes mélangés avec year range)
    expect(screen.getByText(/2 éditions/i)).toBeInTheDocument();
    expect(screen.getByText(/1 édition\b/i)).toBeInTheDocument();
  });

  it("le toggle densité apparaît seulement avec >= 5 releases", () => {
    const fewReleases = Array.from({ length: 3 }, (_, i) =>
      buildRelease({ id: i, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
    );
    const { rerender } = render(
      withQueryClientAndRouter(<SectionVersions game={buildGame(fewReleases)} />),
    );
    expect(screen.queryByRole("button", { name: /détaillé/i })).not.toBeInTheDocument();

    const manyReleases = Array.from({ length: 6 }, (_, i) =>
      buildRelease({ id: i, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
    );
    rerender(withQueryClientAndRouter(<SectionVersions game={buildGame(manyReleases)} />));
    expect(screen.getByRole("button", { name: /détaillé/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /compact/i })).toBeInTheDocument();
  });

  it("click toggle 'Compact' persiste en localStorage", async () => {
    const user = userEvent.setup();
    const releases = Array.from({ length: 6 }, (_, i) =>
      buildRelease({ id: i, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
    );
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    await user.click(screen.getByRole("button", { name: /compact/i }));
    await waitFor(() => expect(localStorage.getItem(DENSITY_KEY)).toBe("compact"));
  });

  it("toggle plateforme open/close avec aria-expanded sync", async () => {
    const user = userEvent.setup();
    const releases = [
      buildRelease({ id: 1, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
    ];
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    const btn = screen.getByRole("button", { name: /pc/i });
    // Default open (1 plateforme dans le top 3).
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    // Click → fermer.
    await user.click(btn);
    expect(btn.getAttribute("aria-expanded")).toBe("false");
  });

  it("computeYearRange affiche range si min != max", () => {
    const releases = [
      buildRelease({
        id: 1,
        release_date: "2017-01-01",
        platform: { id: 1, name: "PC", abbreviation: "PC" },
      }),
      buildRelease({
        id: 2,
        release_date: "2020-06-15",
        platform: { id: 1, name: "PC", abbreviation: "PC" },
      }),
    ];
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    expect(screen.getByText(/2017 → 2020/)).toBeInTheDocument();
  });

  it("computeYearRange affiche année unique si min == max", () => {
    const releases = [
      buildRelease({
        id: 1,
        release_date: "2017-01-01",
        platform: { id: 1, name: "PC", abbreviation: "PC" },
      }),
      buildRelease({
        id: 2,
        release_date: "2017-06-15",
        platform: { id: 1, name: "PC", abbreviation: "PC" },
      }),
    ];
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    expect(screen.getByText(/· 2017/)).toBeInTheDocument();
  });

  it("computeYearRange null quand aucune release n'a release_date", () => {
    const releases = [
      buildRelease({
        id: 1,
        release_date: null,
        platform: { id: 1, name: "PC", abbreviation: "PC" },
      }),
    ];
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    // Pas de "→" sans year range.
    expect(screen.queryByText(/→/)).not.toBeInTheDocument();
  });

  it("lit le mode densité depuis localStorage au mount", () => {
    localStorage.setItem(DENSITY_KEY, "compact");
    const releases = Array.from({ length: 6 }, (_, i) =>
      buildRelease({ id: i, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
    );
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    const compactBtn = screen.getByRole("button", { name: /compact/i });
    expect(compactBtn.getAttribute("aria-pressed")).toBe("true");
  });
});
