/**
 * Tests lib/dates — formatRelative (ISO valide / undefined / invalide / past).
 */

import { formatRelative } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

describe("lib/dates", () => {
  it("formatRelative — renvoie une chaîne pour une date ISO valide", () => {
    const iso = new Date(Date.now() - 86400_000).toISOString();
    expect(formatRelative(iso)).toMatch(/jour|hier|aujourd/i);
  });

  it("formatRelative — renvoie vide pour undefined", () => {
    expect(formatRelative(undefined)).toBe("");
  });

  it("formatRelative — renvoie vide pour string invalide", () => {
    expect(formatRelative("not-a-date")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// formatRelative — branches dates (from lib-utilities-deep)
// ---------------------------------------------------------------------------

describe("formatRelative — branches dates", () => {
  it("retourne '' si undefined", () => {
    expect(formatRelative(undefined)).toBe("");
  });

  it("retourne '' si chaîne invalide", () => {
    expect(formatRelative("garbage")).toBe("");
  });

  it("retourne un texte 'il y a X' pour une date passée", () => {
    const iso = new Date(Date.now() - 60 * 60_000).toISOString();
    const result = formatRelative(iso);
    expect(result).toMatch(/il y a/i);
  });
});
