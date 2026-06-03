/**
 * Tests du helper canonical (D3+D8) — `canonicalUrl` doit toujours pointer
 * le domaine de prod `SITE_URL`, indépendamment de l'origin courant (faux en
 * staging/preview). `LEGAL_BASE_URL` reste un alias de `SITE_URL` (source
 * unique) sans casser les URLs légales.
 */

import { canonicalUrl, LEGAL_BASE_URL, LEGAL_URLS, SITE_URL } from "@gamestackr/constants";
import { describe, expect, it } from "vitest";

describe("canonicalUrl (constants)", () => {
  it("préfixe un path absolu avec SITE_URL", () => {
    expect(canonicalUrl("/games/zelda")).toBe("https://gamestackr.com/games/zelda");
  });

  it("tolère un path sans slash de tête", () => {
    expect(canonicalUrl("studios/nintendo")).toBe("https://gamestackr.com/studios/nintendo");
  });

  it("n'utilise jamais window.location.origin (domaine de prod constant)", () => {
    // Même si l'origin du runtime de test diffère, le canonical reste la prod.
    expect(canonicalUrl("/")).toBe(`${SITE_URL}/`);
  });

  it("LEGAL_BASE_URL est aligné sur SITE_URL (source unique)", () => {
    expect(LEGAL_BASE_URL).toBe(SITE_URL);
  });

  it("les URLs légales restent absolues et préfixées par SITE_URL", () => {
    expect(LEGAL_URLS.privacy.startsWith(SITE_URL)).toBe(true);
    expect(LEGAL_URLS.terms.startsWith(SITE_URL)).toBe(true);
  });
});
