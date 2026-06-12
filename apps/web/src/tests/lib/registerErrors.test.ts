/**
 * Tests du parsing d'erreurs d'inscription (`@gamestackr/utils`).
 * Cœur de l'anti-énumération : l'e-mail ne doit JAMAIS écho le message backend.
 */

import { parseRegisterErrors } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

describe("parseRegisterErrors", () => {
  it("remonte l'erreur username backend telle quelle (non sensible)", () => {
    const errs = parseRegisterErrors(400, {
      username: ["Ce nom d'utilisateur est déjà pris."],
    });
    expect(errs.username).toBe("Ce nom d'utilisateur est déjà pris.");
    expect(errs.general).toBeUndefined();
  });

  it("remonte l'erreur de mot de passe depuis non_field_errors", () => {
    const errs = parseRegisterErrors(400, {
      non_field_errors: ["Ce mot de passe est trop courant."],
    });
    expect(errs.password).toBe("Ce mot de passe est trop courant.");
  });

  it("privilégie un champ `password` explicite sur non_field_errors", () => {
    const errs = parseRegisterErrors(400, {
      password: ["Trop court."],
      non_field_errors: ["Autre."],
    });
    expect(errs.password).toBe("Trop court.");
  });

  it("N'ÉCHO JAMAIS le message backend d'e-mail (anti-énumération)", () => {
    const errs = parseRegisterErrors(400, {
      email: ["Un compte existe déjà avec cet e-mail."],
    });
    // Message FIXE, jamais celui du backend.
    expect(errs.email).toBe("Adresse e-mail invalide.");
    expect(errs.email).not.toMatch(/existe déjà|déjà utilis/i);
    expect(errs.general).toBeUndefined();
  });

  it("mappe accept_terms vers un message fixe", () => {
    const errs = parseRegisterErrors(400, { accept_terms: ["This field is required."] });
    expect(errs.terms).toMatch(/CGU|confidentialité/i);
  });

  it("gère plusieurs champs en erreur simultanément", () => {
    const errs = parseRegisterErrors(400, {
      username: ["Nom invalide."],
      non_field_errors: ["Mot de passe trop courant."],
    });
    expect(errs.username).toBe("Nom invalide.");
    expect(errs.password).toBe("Mot de passe trop courant.");
  });

  it("renvoie un message dédié au throttle (429)", () => {
    const errs = parseRegisterErrors(429, { detail: "Request was throttled." });
    expect(errs.general).toMatch(/trop de tentatives/i);
    // Ne fuit pas le message technique brut.
    expect(errs.general).not.toMatch(/throttled/i);
  });

  it("renvoie un message générique sur 5xx", () => {
    const errs = parseRegisterErrors(500, { detail: "Server Error" });
    expect(errs.general).toMatch(/inscription impossible/i);
  });

  it("tombe sur un message général quand rien n'est mappable", () => {
    expect(parseRegisterErrors(400, { detail: "Bad request" }).general).toBe("Bad request");
    expect(parseRegisterErrors(400, null).general).toMatch(/inscription impossible/i);
    expect(parseRegisterErrors(400, "garbage").general).toMatch(/inscription impossible/i);
    expect(parseRegisterErrors(400, []).general).toMatch(/inscription impossible/i);
  });
});
