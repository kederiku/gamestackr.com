/**
 * Tests formatDuration + formatDurationLong — edge cases, secondes, minutes, heures.
 */

import { formatDuration, formatDurationLong } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

describe("formatDuration — edge cases", () => {
  it("retourne '0s' pour 0 ou négatif", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(-10)).toBe("0s");
  });

  it("formate les secondes uniquement", () => {
    expect(formatDuration(45)).toBe("45s");
  });

  it("formate les minutes + secondes", () => {
    expect(formatDuration(125)).toBe("2m 5s");
  });

  it("formate les minutes seulement quand secondes = 0", () => {
    expect(formatDuration(120)).toBe("2m");
  });

  it("formate les heures + minutes", () => {
    expect(formatDuration(3 * 3600 + 30 * 60)).toBe("3h 30m");
  });

  it("formate les heures seulement quand minutes = 0", () => {
    expect(formatDuration(3 * 3600)).toBe("3h");
  });
});

describe("formatDurationLong — sans secondes", () => {
  it("retourne '0 min' pour 0 ou négatif", () => {
    expect(formatDurationLong(0)).toBe("0 min");
    expect(formatDurationLong(-5)).toBe("0 min");
  });

  it("minimum '1 min' pour durée sous une minute", () => {
    expect(formatDurationLong(30)).toBe("1 min");
  });

  it("formate les minutes", () => {
    expect(formatDurationLong(15 * 60)).toBe("15 min");
  });

  it("formate les heures + minutes", () => {
    expect(formatDurationLong(2 * 3600 + 15 * 60)).toBe("2h 15min");
  });

  it("formate les heures seulement", () => {
    expect(formatDurationLong(3 * 3600)).toBe("3h");
  });
});
