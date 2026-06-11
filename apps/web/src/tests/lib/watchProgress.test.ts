/**
 * Tests de `computeWatchProgress` (@gamestackr/utils) — clamp, ratio,
 * restant, pourcentage. Calcul partagé entre ContinueWatching (home),
 * HistoryRow (/profile/history) et l'écran /history mobile.
 */

import { computeWatchProgress } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

describe("computeWatchProgress", () => {
  it("cas nominal : 150s sur 600s → 25%", () => {
    expect(computeWatchProgress(150, 600)).toEqual({
      safeProgress: 150,
      progressRatio: 0.25,
      remainingSeconds: 450,
      percent: 25,
    });
  });

  it("clamp une progression négative à 0", () => {
    expect(computeWatchProgress(-30, 600)).toEqual({
      safeProgress: 0,
      progressRatio: 0,
      remainingSeconds: 600,
      percent: 0,
    });
  });

  it("clamp une progression qui dépasse la durée (player YouTube imprécis)", () => {
    expect(computeWatchProgress(700, 600)).toEqual({
      safeProgress: 600,
      progressRatio: 1,
      remainingSeconds: 0,
      percent: 100,
    });
  });

  it("durée nulle → tout à zéro (pas de division par 0)", () => {
    expect(computeWatchProgress(120, 0)).toEqual({
      safeProgress: 0,
      progressRatio: 0,
      remainingSeconds: 0,
      percent: 0,
    });
  });

  it("arrondit le pourcentage à l'entier le plus proche", () => {
    expect(computeWatchProgress(100, 300).percent).toBe(33);
    expect(computeWatchProgress(200, 300).percent).toBe(67);
  });
});
