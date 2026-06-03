/**
 * Tests du registre de clés localStorage — cohérence du préfixe + clé
 * dynamique des décennies studio + valeur figée de la clé cookie-notice.
 */

import { describe, expect, it } from "vitest";
import { STORAGE_KEYS, studioGamesDecadesKey } from "@/lib/storageKeys";

describe("storageKeys", () => {
  it("toutes les clés statiques sont préfixées gamestackr.", () => {
    for (const key of Object.values(STORAGE_KEYS)) {
      expect(key.startsWith("gamestackr.")).toBe(true);
    }
  });

  it("aucune clé statique en double", () => {
    const values = Object.values(STORAGE_KEYS);
    expect(new Set(values).size).toBe(values.length);
  });

  it("la clé cookie-notice garde sa valeur historique (ne pas casser le consentement)", () => {
    // Cette valeur ne doit JAMAIS changer : sinon le bandeau cookies se
    // ré-affiche à tous les utilisateurs ayant déjà fermé l'ancienne.
    expect(STORAGE_KEYS.cookieNotice).toBe("gamestackr.cookie-notice");
  });

  it("studioGamesDecadesKey est préfixée et scopée slug+role (role en minuscule)", () => {
    const key = studioGamesDecadesKey("nintendo", "DEVELOPER");
    expect(key).toBe("gamestackr.studio-games-decades-nintendo-developer");
  });
});
