/**
 * Tests unitaires des fonctions pures de browseFilters.ts — partagées
 * web + mobile. Les hooks `useBrowseFilters` ont leurs propres tests dans
 * tests/hooks/useBrowseFilters.test.tsx ; ce fichier couvre les edge cases
 * des primitives qui ne sont pas atteints par les tests de hooks.
 */

import {
  appliedToInfiniteFilters,
  computeHasActiveFilters,
  DEFAULT_ORDERING,
  emptyBrowseFilterState,
  parseFilterInt,
  parseOrdering,
  removeFromBrowseState,
  toggleId,
  VALID_ORDERINGS,
} from "@gamestackr/api-client";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// parseOrdering
// ---------------------------------------------------------------------------

describe("parseOrdering", () => {
  it("retourne DEFAULT_ORDERING pour une valeur invalide", () => {
    expect(parseOrdering("hack")).toBe(DEFAULT_ORDERING);
  });

  it("retourne DEFAULT_ORDERING pour null", () => {
    expect(parseOrdering(null)).toBe(DEFAULT_ORDERING);
  });

  it("retourne DEFAULT_ORDERING pour undefined", () => {
    expect(parseOrdering(undefined)).toBe(DEFAULT_ORDERING);
  });

  it("accepte chaque valeur de VALID_ORDERINGS telle quelle", () => {
    for (const ordering of VALID_ORDERINGS) {
      expect(parseOrdering(ordering)).toBe(ordering);
    }
  });
});

// ---------------------------------------------------------------------------
// parseFilterInt
// ---------------------------------------------------------------------------

describe("parseFilterInt", () => {
  it("retourne undefined pour null", () => {
    expect(parseFilterInt(null)).toBeUndefined();
  });

  it("retourne undefined pour une chaîne vide", () => {
    expect(parseFilterInt("")).toBeUndefined();
  });

  it("retourne undefined pour undefined", () => {
    expect(parseFilterInt(undefined)).toBeUndefined();
  });

  it("retourne undefined pour une chaîne non numérique", () => {
    expect(parseFilterInt("abc")).toBeUndefined();
  });

  it("retourne la partie entière pour '12abc' (comportement parseInt)", () => {
    // parseInt('12abc', 10) === 12 — comportement documenté et volontaire
    expect(parseFilterInt("12abc")).toBe(12);
  });

  it("retourne un entier négatif valide (-5)", () => {
    expect(parseFilterInt("-5")).toBe(-5);
  });

  it("retourne l'entier pour une chaîne numérique valide", () => {
    expect(parseFilterInt("42")).toBe(42);
  });
});

// ---------------------------------------------------------------------------
// toggleId
// ---------------------------------------------------------------------------

describe("toggleId", () => {
  it("ajoute l'id s'il est absent de la liste", () => {
    expect(toggleId([1, 2], 3)).toEqual([1, 2, 3]);
  });

  it("retire l'id s'il est déjà présent", () => {
    expect(toggleId([1, 2, 3], 2)).toEqual([1, 3]);
  });

  it("ne mute pas la référence d'entrée (immuabilité)", () => {
    const original = [1, 2];
    const result = toggleId(original, 3);
    // La liste d'origine ne doit pas être modifiée
    expect(original).toEqual([1, 2]);
    expect(result).not.toBe(original);
  });

  it("retourne une nouvelle référence même quand rien ne change (ajout sur liste vide)", () => {
    const original: number[] = [];
    const result = toggleId(original, 5);
    expect(result).not.toBe(original);
    expect(result).toEqual([5]);
  });
});

// ---------------------------------------------------------------------------
// removeFromBrowseState
// ---------------------------------------------------------------------------

describe("removeFromBrowseState", () => {
  const base = {
    ...emptyBrowseFilterState(),
    genreIds: [1, 2],
    tagIds: [10],
    platformIds: [3],
    studioIds: [42],
    franchiseId: 7 as number | undefined,
    yearMin: 2015 as number | undefined,
    yearMax: 2024 as number | undefined,
  };

  it("kind 'genre' retire l'id ciblé", () => {
    const result = removeFromBrowseState(base, "genre", 1);
    expect(result.genreIds).toEqual([2]);
  });

  it("kind 'tag' retire l'id ciblé", () => {
    const result = removeFromBrowseState(base, "tag", 10);
    expect(result.tagIds).toEqual([]);
  });

  it("kind 'platform' retire l'id ciblé", () => {
    const result = removeFromBrowseState(base, "platform", 3);
    expect(result.platformIds).toEqual([]);
  });

  it("kind 'studio' retire l'id ciblé", () => {
    const result = removeFromBrowseState(base, "studio", 42);
    expect(result.studioIds).toEqual([]);
  });

  it("kind 'franchise' efface franchiseId (sans id nécessaire)", () => {
    const result = removeFromBrowseState(base, "franchise", undefined);
    expect(result.franchiseId).toBeUndefined();
  });

  it("kind 'year' efface yearMin ET yearMax", () => {
    const result = removeFromBrowseState(base, "year", undefined);
    expect(result.yearMin).toBeUndefined();
    expect(result.yearMax).toBeUndefined();
  });

  it("id undefined sur un kind liste → state inchangé (même référence)", () => {
    const result = removeFromBrowseState(base, "genre", undefined);
    expect(result).toBe(base);
  });
});

// ---------------------------------------------------------------------------
// appliedToInfiniteFilters
// ---------------------------------------------------------------------------

describe("appliedToInfiniteFilters", () => {
  it("listes vides → undefined (pas de ?genre= vide dans l'URL)", () => {
    const state = emptyBrowseFilterState();
    const result = appliedToInfiniteFilters(state, undefined);
    expect(result.genres).toBeUndefined();
    expect(result.tags).toBeUndefined();
    expect(result.platforms).toBeUndefined();
    expect(result.companies).toBeUndefined();
  });

  it("search '' → undefined", () => {
    const result = appliedToInfiniteFilters(emptyBrowseFilterState(), "");
    expect(result.search).toBeUndefined();
  });

  it("search undefined → undefined", () => {
    const result = appliedToInfiniteFilters(emptyBrowseFilterState(), undefined);
    expect(result.search).toBeUndefined();
  });

  it("studioIds sont mappés vers companies dans les filtres", () => {
    const state = { ...emptyBrowseFilterState(), studioIds: [10, 20] };
    const result = appliedToInfiniteFilters(state, undefined);
    expect(result.companies).toEqual([10, 20]);
  });

  it("listes non vides → transmises telles quelles", () => {
    const state = {
      ...emptyBrowseFilterState(),
      genreIds: [1, 2],
      tagIds: [5],
      platformIds: [3],
    };
    const result = appliedToInfiniteFilters(state, "rpg");
    expect(result.genres).toEqual([1, 2]);
    expect(result.tags).toEqual([5]);
    expect(result.platforms).toEqual([3]);
    expect(result.search).toBe("rpg");
  });
});

// ---------------------------------------------------------------------------
// computeHasActiveFilters
// ---------------------------------------------------------------------------

describe("computeHasActiveFilters", () => {
  it("false sur un état entièrement vide + search vide", () => {
    expect(computeHasActiveFilters(emptyBrowseFilterState(), "")).toBe(false);
  });

  it("true si search non vide", () => {
    expect(computeHasActiveFilters(emptyBrowseFilterState(), "zelda")).toBe(true);
  });

  it("true si genreIds non vide", () => {
    expect(computeHasActiveFilters({ ...emptyBrowseFilterState(), genreIds: [1] }, "")).toBe(true);
  });

  it("true si tagIds non vide", () => {
    expect(computeHasActiveFilters({ ...emptyBrowseFilterState(), tagIds: [2] }, "")).toBe(true);
  });

  it("true si platformIds non vide", () => {
    expect(computeHasActiveFilters({ ...emptyBrowseFilterState(), platformIds: [3] }, "")).toBe(
      true,
    );
  });

  it("true si studioIds non vide", () => {
    expect(computeHasActiveFilters({ ...emptyBrowseFilterState(), studioIds: [42] }, "")).toBe(
      true,
    );
  });

  it("true si franchiseId défini", () => {
    expect(computeHasActiveFilters({ ...emptyBrowseFilterState(), franchiseId: 7 }, "")).toBe(true);
  });

  it("true si yearMin défini", () => {
    expect(computeHasActiveFilters({ ...emptyBrowseFilterState(), yearMin: 2015 }, "")).toBe(true);
  });

  it("true si yearMax défini", () => {
    expect(computeHasActiveFilters({ ...emptyBrowseFilterState(), yearMax: 2024 }, "")).toBe(true);
  });
});
