/**
 * Tests getGreeting — chaîne non vide + tranches horaires.
 */

import { getGreeting } from "@gamestackr/utils";
import { describe, expect, it, vi } from "vitest";

describe("getGreeting", () => {
  it("retourne une chaîne non vide", () => {
    expect(getGreeting()).toMatch(/Bonjour|Bonsoir|Bonne nuit|Bon après-midi/);
  });
});

// ---------------------------------------------------------------------------
// getGreeting — toutes les tranches horaires (branches, from lib-utilities-deep)
// ---------------------------------------------------------------------------

describe("getGreeting — toutes les tranches horaires (branches)", () => {
  it("retourne 'Bonne nuit' avant 6h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 3, 0, 0));
    expect(getGreeting()).toBe("Bonne nuit");
    vi.useRealTimers();
  });

  it("retourne 'Bonjour' entre 6h et midi", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 9, 0, 0));
    expect(getGreeting()).toBe("Bonjour");
    vi.useRealTimers();
  });

  it("retourne 'Bon après-midi' entre 12h et 18h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 14, 0, 0));
    expect(getGreeting()).toBe("Bon après-midi");
    vi.useRealTimers();
  });

  it("retourne 'Bonsoir' à partir de 18h", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 0, 1, 20, 0, 0));
    expect(getGreeting()).toBe("Bonsoir");
    vi.useRealTimers();
  });
});
