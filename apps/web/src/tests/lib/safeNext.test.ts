/**
 * Tests unitaires de `safeNext` — protection contre les open-redirects
 * sur le paramètre `?next=` de la page de connexion.
 *
 * `safeNext` est une fonction pure exportée depuis src/routes/login.tsx.
 * Ces tests verrouillent le comportement de sanitisation de manière
 * déterministe, indépendamment du rendu React.
 */

import { describe, expect, it } from "vitest";
import { safeNext } from "@/routes/login";

describe("safeNext — chemins internes valides", () => {
  it("retourne le chemin tel quel pour un chemin interne valide", () => {
    expect(safeNext("/profile")).toBe("/profile");
  });

  it("retourne le chemin avec query string pour un chemin interne valide", () => {
    expect(safeNext("/profile?tab=settings")).toBe("/profile?tab=settings");
  });

  it("retourne le chemin avec fragment pour un chemin interne valide", () => {
    expect(safeNext("/games/hollow-knight#reviews")).toBe("/games/hollow-knight#reviews");
  });

  it("retourne '/' pour la racine", () => {
    expect(safeNext("/")).toBe("/");
  });
});

describe("safeNext — rejets (retournent '/')", () => {
  it("retourne '/' pour null", () => {
    expect(safeNext(null)).toBe("/");
  });

  it("retourne '/' pour une chaîne vide", () => {
    expect(safeNext("")).toBe("/");
  });

  it("retourne '/' pour une URL absolue externe (https://evil.com)", () => {
    expect(safeNext("https://evil.com")).toBe("/");
  });

  it("retourne '/' pour une URL relative-de-protocole (//attacker.com)", () => {
    // Protection contre le vecteur d'open-redirect le plus courant :
    // //attacker.com commence par "/" mais est interprété comme une URL externe.
    expect(safeNext("//attacker.com")).toBe("/");
  });

  it("retourne '/' pour une URL javascript: (XSS via redirect)", () => {
    // "javascript:alert(1)" ne commence pas par "/" → rejeté.
    expect(safeNext("javascript:alert(1)")).toBe("/");
  });

  it("retourne '/' pour data:", () => {
    expect(safeNext("data:text/html,<script>")).toBe("/");
  });

  it("retourne '/' si next commence par /login (évite les boucles)", () => {
    expect(safeNext("/login")).toBe("/");
  });

  it("retourne '/' si next commence par /login/ avec sous-chemin", () => {
    expect(safeNext("/login/redirect")).toBe("/");
  });

  it("retourne '/' pour //attacker.com/path (variante avec chemin)", () => {
    expect(safeNext("//attacker.com/path")).toBe("/");
  });
});
