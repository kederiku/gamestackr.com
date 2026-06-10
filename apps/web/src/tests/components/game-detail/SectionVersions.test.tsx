/**
 * Tests pour `SectionVersions` + `DensityToggle` interne.
 * Cible 53% branches / 28% fonctions avant.
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SectionVersions } from "@/components/game-detail/SectionVersions";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import { migrateLegacyDisplayPrefs, useDisplayPrefsStore } from "@/prefs/store";
import { withQueryClientAndRouter } from "../../utils";

const LEGACY_DENSITY_KEY = STORAGE_KEYS.gameDetailVersionsDensity;

const buildGame = (releases: unknown[] = []) =>
  ({
    id: 1,
    name: "Hollow Knight",
    releases,
  }) as never;

const buildRelease = (overrides: Record<string, unknown> = {}) => ({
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
  beforeEach(() => {
    // Store singleton : reset de la pref AVANT clear (le middleware persist
    // écrit à chaque set).
    useDisplayPrefsStore.setState({ gameDetailVersionsDensity: "comfortable" });
    localStorage.clear();
  });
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

  it("click toggle 'Compact' persiste via le store prefs", async () => {
    const user = userEvent.setup();
    const releases = Array.from({ length: 6 }, (_, i) =>
      buildRelease({ id: i, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
    );
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    await user.click(screen.getByRole("button", { name: /compact/i }));
    await waitFor(() => {
      const raw = localStorage.getItem(STORAGE_KEYS.displayPrefs);
      const persisted = JSON.parse(raw ?? "{}") as {
        state?: { gameDetailVersionsDensity?: string };
      };
      expect(persisted.state?.gameDetailVersionsDensity).toBe("compact");
    });
  });

  it("toggle plateforme open/close avec aria-expanded sync", async () => {
    const user = userEvent.setup();
    const releases = [buildRelease({ id: 1, platform: { id: 1, name: "PC", abbreviation: "PC" } })];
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

  it("lit le mode densité depuis l'ancienne clé RAW au mount (migration douce)", async () => {
    localStorage.setItem(LEGACY_DENSITY_KEY, "compact");
    migrateLegacyDisplayPrefs();
    await useDisplayPrefsStore.persist.rehydrate();
    const releases = Array.from({ length: 6 }, (_, i) =>
      buildRelease({ id: i, platform: { id: 1, name: "PC", abbreviation: "PC" } }),
    );
    render(withQueryClientAndRouter(<SectionVersions game={buildGame(releases)} />));
    const compactBtn = screen.getByRole("button", { name: /compact/i });
    expect(compactBtn.getAttribute("aria-pressed")).toBe("true");
    // La clé RAW a été absorbée puis supprimée.
    expect(localStorage.getItem(LEGACY_DENSITY_KEY)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// SectionVersions — branches additionnelles (from game-detail-sections)
// ---------------------------------------------------------------------------

describe("SectionVersions — branches additionnelles", () => {
  // biome-ignore lint/suspicious/noExplicitAny: minimal fixture
  const buildGameRich = (overrides: Record<string, unknown> = {}): any => ({
    id: 1,
    slug: "test-game",
    name: "Test Game",
    description: "desc",
    category: "MAIN_GAME",
    genres: [],
    franchises: [],
    tags: [],
    companies: [],
    releases: [],
    age_ratings: [],
    assets: [],
    children: [],
    ...overrides,
  });

  it("affiche 'Aucune version référencée' quand releases vide", () => {
    render(withQueryClientAndRouter(<SectionVersions game={buildGameRich()} />));
    expect(screen.getByText(/Aucune version référencée/i)).toBeInTheDocument();
  });

  it("groupe les releases par plateforme et affiche l'abréviation", () => {
    const game = buildGameRich({
      releases: [
        {
          id: 1,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5" },
        },
        {
          id: 2,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 1, name: "PlayStation 5", abbreviation: "PS5" },
        },
        {
          id: 3,
          edition: "",
          release_date: "2020-12-10",
          is_worldwide: true,
          countries: [],
          status: "RELEASED",
          covers: [],
          platform: { id: 2, name: "PC", abbreviation: "PC" },
        },
      ],
    });
    render(withQueryClientAndRouter(<SectionVersions game={game} />));
    // 2 group headers : PS5 et PC
    expect(screen.getAllByText("PS5").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("PlayStation 5")).toBeInTheDocument();
    // "PC" est à la fois l'abréviation et le name de la plateforme PC, donc
    // il apparaît 2x dans le header de groupe.
    expect(screen.getAllByText("PC").length).toBeGreaterThanOrEqual(2);
  });

  // Note (vague 2) : "Classification détaillée" est désormais rendue par
  // SectionDetails (cf. test dans le describe SectionDetails ci-dessus) —
  // c'est de la méta éditoriale, pas une donnée de release.
});
