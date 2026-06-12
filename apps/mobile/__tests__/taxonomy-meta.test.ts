/**
 * Tests des helpers purs de meta-lines taxonomies (taxonomyMeta.ts) —
 * logique copiée du web (FranchiseHubPage.formatYearRange + StudioHero
 * dateRange) : on verrouille les libellés pour garantir la parité.
 */

import {
  buildFranchiseMetaLine,
  buildStudioMetaLine,
  formatYearRange,
} from "@/components/taxonomy/taxonomyMeta";

describe("formatYearRange", () => {
  it("deux bornes distinctes → '1987 → 2024'", () => {
    expect(formatYearRange(1987, 2024)).toBe("1987 → 2024");
  });

  it("bornes identiques → année seule", () => {
    expect(formatYearRange(2017, 2017)).toBe("2017");
  });

  it("première borne seule → 'Depuis 1987'", () => {
    expect(formatYearRange(1987, null)).toBe("Depuis 1987");
  });

  it("dernière borne seule → 'Jusqu'à 2024'", () => {
    expect(formatYearRange(null, 2024)).toBe("Jusqu'à 2024");
  });

  it("aucune borne → null", () => {
    expect(formatYearRange(null, null)).toBeNull();
    expect(formatYearRange(undefined, undefined)).toBeNull();
  });
});

describe("buildFranchiseMetaLine", () => {
  it("meta-line complète : jeux + années d'histoire + year range", () => {
    expect(
      buildFranchiseMetaLine({
        games_count: 12,
        first_release_year: 1987,
        last_release_year: 2024,
      }),
    ).toBe("12 jeux · 37 années d'histoire · 1987 → 2024");
  });

  it("singulier : 1 jeu, 1 année", () => {
    expect(
      buildFranchiseMetaLine({
        games_count: 1,
        first_release_year: 2020,
        last_release_year: 2021,
      }),
    ).toBe("1 jeu · 1 année d'histoire · 2020 → 2021");
  });

  it("single-year : pas d'« années d'histoire », année seule", () => {
    expect(
      buildFranchiseMetaLine({
        games_count: 3,
        first_release_year: 2017,
        last_release_year: 2017,
      }),
    ).toBe("3 jeux · 2017");
  });

  it("sans années : compteur seul", () => {
    expect(buildFranchiseMetaLine({ games_count: 5 })).toBe("5 jeux");
  });

  it("rien à dire → undefined (fallback compteur du hub)", () => {
    expect(buildFranchiseMetaLine({ games_count: 0 })).toBeUndefined();
  });
});

describe("buildStudioMetaLine", () => {
  it("pays + plage fondé–fermé", () => {
    expect(
      buildStudioMetaLine({
        country: { name: "Japon" },
        founded_year: 1986,
        closed_year: 2021,
      }),
    ).toBe("Japon · 1986 – 2021");
  });

  it("studio actif → 'Depuis YYYY'", () => {
    expect(buildStudioMetaLine({ country: { name: "France" }, founded_year: 2009 })).toBe(
      "France · Depuis 2009",
    );
  });

  it("pays seul / dates seules", () => {
    expect(buildStudioMetaLine({ country: { name: "Suède" } })).toBe("Suède");
    expect(buildStudioMetaLine({ founded_year: 1991 })).toBe("Depuis 1991");
  });

  it("aucune info → undefined (fallback compteur du hub)", () => {
    expect(buildStudioMetaLine({})).toBeUndefined();
  });
});
