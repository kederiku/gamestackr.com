/**
 * Tests unitaires de `safeNext` — sanitisation du `?next=` reçu via deep link
 * (parité web : apps/web/src/tests/lib/safeNext.test.ts).
 *
 * Règles vérifiées :
 * - chemin interne valide → passe tel quel ;
 * - absent / URL absolue / "//" (protocol-relative) → repli home ;
 * - /login et /register → repli home (évite les boucles de redirection :
 *   ces écrans redirigent eux-mêmes vers `next` quand on est déjà connecté).
 */

import { safeNext } from "@/auth/safeNext";

const HOME = "/(app)/(tabs)";

describe("safeNext", () => {
  it("laisse passer un chemin interne valide", () => {
    expect(safeNext("/games/zelda")).toBe("/games/zelda");
    expect(safeNext("/playlists/42")).toBe("/playlists/42");
  });

  it("replie sur la home quand next est absent ou vide", () => {
    expect(safeNext(undefined)).toBe(HOME);
    expect(safeNext("")).toBe(HOME);
  });

  it("rejette une URL absolue externe (open redirect)", () => {
    expect(safeNext("https://attacker.com")).toBe(HOME);
    expect(safeNext("javascript:alert(1)")).toBe(HOME);
  });

  it("rejette une URL relative-de-protocole //attacker.com", () => {
    expect(safeNext("//attacker.com")).toBe(HOME);
  });

  it("rejette /login (boucle de redirection)", () => {
    expect(safeNext("/login")).toBe(HOME);
    expect(safeNext("/login?next=/games/zelda")).toBe(HOME);
  });

  it("rejette /register (boucle de redirection)", () => {
    expect(safeNext("/register")).toBe(HOME);
  });
});
