/**
 * Tests du helper canonical (D3+D8) — `canonicalUrl` doit toujours pointer
 * le domaine de prod `SITE_URL`, indépendamment de l'origin courant (faux en
 * staging/preview). `LEGAL_BASE_URL` reste un alias de `SITE_URL` (source
 * unique) sans casser les URLs légales.
 *
 * Risque RGPD : LEGAL_PATHS/CONTACT_PATH sont la source de vérité partagée
 * avec le mobile (expo-web-browser ouvre une 404 sur la politique de
 * confidentialité si les chemins divergent). Ces tests verrouillent les
 * VALEURS EXACTES pour détecter tout renommage de route.
 */

import {
  CONTACT_PATH,
  CONTACT_URL,
  canonicalUrl,
  LEGAL_BASE_URL,
  LEGAL_PATHS,
  LEGAL_URLS,
  SITE_URL,
} from "@gamestackr/constants";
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

// Verrou RGPD : les valeurs exactes de LEGAL_PATHS sont la source de vérité
// partagée web ↔ mobile. Un renommage de route casserait silencieusement les
// liens expo-web-browser côté mobile (ouverture d'une 404 sur la politique de
// confidentialité). Ces tests figent les chemins exacts — toute modification
// doit être intentionnelle et propagée.
describe("LEGAL_PATHS — valeurs exactes (lock anti-drift mobile)", () => {
  it("privacy → '/confidentialite'", () => {
    expect(LEGAL_PATHS.privacy).toBe("/confidentialite");
  });

  it("terms → '/cgu'", () => {
    expect(LEGAL_PATHS.terms).toBe("/cgu");
  });

  it("legalNotice → '/mentions-legales'", () => {
    expect(LEGAL_PATHS.legalNotice).toBe("/mentions-legales");
  });

  it("cookies → '/cookies'", () => {
    expect(LEGAL_PATHS.cookies).toBe("/cookies");
  });
});

describe("CONTACT_PATH — valeur exacte", () => {
  it("CONTACT_PATH → '/contact'", () => {
    expect(CONTACT_PATH).toBe("/contact");
  });
});

// Cohérence LEGAL_URLS[k] === SITE_URL + LEGAL_PATHS[k] pour chaque clé.
// Garantit que la construction LEGAL_URLS ne diverge pas de LEGAL_PATHS
// (ex. faute de frappe dans un template literal).
describe("cohérence LEGAL_URLS ↔ SITE_URL + LEGAL_PATHS", () => {
  it("privacy : LEGAL_URLS.privacy === SITE_URL + LEGAL_PATHS.privacy", () => {
    expect(LEGAL_URLS.privacy).toBe(`${SITE_URL}${LEGAL_PATHS.privacy}`);
  });

  it("terms : LEGAL_URLS.terms === SITE_URL + LEGAL_PATHS.terms", () => {
    expect(LEGAL_URLS.terms).toBe(`${SITE_URL}${LEGAL_PATHS.terms}`);
  });

  it("legalNotice : LEGAL_URLS.legalNotice === SITE_URL + LEGAL_PATHS.legalNotice", () => {
    expect(LEGAL_URLS.legalNotice).toBe(`${SITE_URL}${LEGAL_PATHS.legalNotice}`);
  });

  it("cookies : LEGAL_URLS.cookies === SITE_URL + LEGAL_PATHS.cookies", () => {
    expect(LEGAL_URLS.cookies).toBe(`${SITE_URL}${LEGAL_PATHS.cookies}`);
  });

  it("CONTACT_URL === SITE_URL + CONTACT_PATH", () => {
    expect(CONTACT_URL).toBe(`${SITE_URL}${CONTACT_PATH}`);
  });
});
