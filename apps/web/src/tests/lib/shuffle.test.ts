/**
 * Tests shuffle — taille préservée + non-mutation de l'entrée.
 */

import { describe, expect, it } from "vitest";
import { shuffle } from "@/lib/shuffle";

describe("shuffle", () => {
  it("retourne un tableau de la même longueur", () => {
    const input = [1, 2, 3, 4, 5];
    expect(shuffle(input)).toHaveLength(5);
  });

  it("ne mute pas l'entrée", () => {
    const input = [1, 2, 3];
    shuffle(input);
    expect(input).toEqual([1, 2, 3]);
  });
});
