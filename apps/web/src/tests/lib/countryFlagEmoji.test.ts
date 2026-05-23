/**
 * Tests lib/countryFlagEmoji — pure helper (code ISO → emoji drapeau).
 */

import { countryFlagEmoji } from "@gamestackr/api-client";
import { describe, expect, it } from "vitest";

describe("countryFlagEmoji", () => {
  it("convertit un code ISO valide en emoji", () => {
    expect(countryFlagEmoji("FR")).toBe("\u{1F1EB}\u{1F1F7}"); // 🇫🇷
    expect(countryFlagEmoji("US")).toBe("\u{1F1FA}\u{1F1F8}"); // 🇺🇸
    expect(countryFlagEmoji("CA")).toBe("\u{1F1E8}\u{1F1E6}"); // 🇨🇦
  });

  it("upper-case automatiquement le code", () => {
    expect(countryFlagEmoji("fr")).toBe("\u{1F1EB}\u{1F1F7}");
  });

  it("retourne le code tel quel si invalide", () => {
    expect(countryFlagEmoji("FRANCE")).toBe("FRANCE");
    expect(countryFlagEmoji("X")).toBe("X");
    expect(countryFlagEmoji("")).toBe("");
  });
});
