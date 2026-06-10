/**
 * Tests de `creatorGradient` — gradient déterministe depuis le slug,
 * fallback `DEFAULT_CREATOR_GRADIENT` sans slug.
 */

import { colorFromString } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";
import { creatorGradient, DEFAULT_CREATOR_GRADIENT } from "@/lib/colors";

describe("creatorGradient", () => {
  it("sans slug (undefined / null / vide) → fallback violet → rose", () => {
    const fallback = `linear-gradient(135deg, ${DEFAULT_CREATOR_GRADIENT.from}, ${DEFAULT_CREATOR_GRADIENT.to})`;
    expect(creatorGradient()).toBe(fallback);
    expect(creatorGradient(null)).toBe(fallback);
    expect(creatorGradient("")).toBe(fallback);
    expect(fallback).toBe("linear-gradient(135deg, #a855f7, #ec4899)");
  });

  it("avec slug → gradient déterministe issu de colorFromString", () => {
    const { from, to } = colorFromString("vykker");
    expect(creatorGradient("vykker")).toBe(`linear-gradient(135deg, ${from}, ${to})`);
  });

  it("stable : deux appels avec le même slug donnent le même gradient", () => {
    expect(creatorGradient("loot-vault")).toBe(creatorGradient("loot-vault"));
  });

  it("deux slugs différents donnent (en pratique) des gradients différents", () => {
    expect(creatorGradient("vykker")).not.toBe(creatorGradient("pixel-academy"));
  });
});
