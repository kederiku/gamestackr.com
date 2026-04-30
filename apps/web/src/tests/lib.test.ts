import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";
import { colorFromString } from "@/lib/colors";
import { getGreeting } from "@/lib/greeting";
import { shuffle } from "@/lib/shuffle";

describe("cn", () => {
  it("fusionne les classes Tailwind", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(cn("text-red-500", "text-blue-500")).toBe("text-blue-500");
  });
});

describe("colorFromString", () => {
  it("retourne la même couleur pour le même slug", () => {
    expect(colorFromString("the-witcher-3")).toEqual(colorFromString("the-witcher-3"));
  });

  it("retourne des couleurs différentes pour des slugs différents", () => {
    expect(colorFromString("a")).not.toEqual(colorFromString("b"));
  });
});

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

describe("getGreeting", () => {
  it("retourne une chaîne non vide", () => {
    expect(getGreeting()).toMatch(/Bonjour|Bonsoir|Bonne nuit|Bon après-midi/);
  });
});
