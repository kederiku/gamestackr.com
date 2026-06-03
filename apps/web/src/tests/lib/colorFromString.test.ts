/**
 * Tests colorFromString — déterminisme + différenciation + chaîne vide.
 */

import { colorFromString } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

describe("colorFromString", () => {
  it("retourne la même couleur pour le même slug", () => {
    expect(colorFromString("the-witcher-3")).toEqual(colorFromString("the-witcher-3"));
  });

  it("retourne des couleurs différentes pour des slugs différents", () => {
    expect(colorFromString("a")).not.toEqual(colorFromString("b"));
  });
});

// ---------------------------------------------------------------------------
// colorFromString — déterminisme (from lib-utilities-deep)
// ---------------------------------------------------------------------------

describe("colorFromString — déterminisme", () => {
  it("mêmes slugs → mêmes couleurs (stable)", () => {
    const c1 = colorFromString("hollow-knight");
    const c2 = colorFromString("hollow-knight");
    expect(c1).toEqual(c2);
  });

  it("slugs différents → couleurs probablement différentes", () => {
    const c1 = colorFromString("hollow-knight");
    const c2 = colorFromString("the-witcher");
    expect(c1.from).not.toBe(c2.from);
  });

  it("chaîne vide → couleur valide", () => {
    const c = colorFromString("");
    expect(c.from).toMatch(/^hsl\(/);
    expect(c.to).toMatch(/^hsl\(/);
  });
});
