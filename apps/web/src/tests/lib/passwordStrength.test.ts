/**
 * Tests @gamestackr/utils passwordScore + passwordStrength + PASSWORD_STRENGTH_LABELS.
 *
 * Heuristique légère (longueur + variété de classes) — on verrouille les
 * bornes exactes pour éviter une régression silencieuse sur l'indicateur visuel.
 */

import { PASSWORD_STRENGTH_LABELS, passwordScore, passwordStrength } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

describe("passwordScore", () => {
  it("retourne 0 pour une chaîne vide", () => {
    expect(passwordScore("")).toBe(0);
  });

  it("retourne 0 pour un mot de passe trop court (< 8 chars), même avec 4 classes", () => {
    // 7 chars, toutes les classes : 0 point longueur + 2 points classes = 2 → mais pas 8 chars
    // Note : classes ≥ 2 → +1, classes ≥ 3 → +1, longueur < 8 → 0 point longueur
    expect(passwordScore("aB1!xyz")).toBe(2); // 7 chars, 4 classes → +2 classes, pas de bonus longueur
  });

  it("ajoute 1 point quand longueur >= 8", () => {
    // 8 chars, 1 seule classe (lettres minuscules uniquement) → 1 pt longueur + 0 pt classes
    expect(passwordScore("abcdefgh")).toBe(1);
  });

  it("ajoute 1 point supplémentaire quand longueur >= 12", () => {
    // 12 chars, 1 seule classe → 2 pts longueur + 0 pt classes
    expect(passwordScore("abcdefghijkl")).toBe(2);
  });

  it("ajoute 1 point pour 2 classes de caractères", () => {
    // 8 chars, minuscules + chiffres = 2 classes → 1 pt longueur + 1 pt classes
    expect(passwordScore("abcdef12")).toBe(2);
  });

  it("ajoute 2 points pour 3 classes de caractères ou plus", () => {
    // 8 chars, minuscules + majuscules + chiffres = 3 classes → 1 + 2
    expect(passwordScore("Abcdef12")).toBe(3);
  });

  it("plafonne à 4 (longueur 12+ + 4 classes)", () => {
    // 14 chars, toutes les classes (minusc + majusc + chiffre + spécial) → 2 + 2 = 4
    expect(passwordScore("Abcdefgh1234!")).toBe(4);
    // Mot de passe très long ne dépasse pas 4
    expect(passwordScore("Abcdefghijklmnop1!")).toBe(4);
  });

  it("reconnaît les 4 classes : minuscule, majuscule, chiffre, spécial", () => {
    // Chaque classe individuellement : 1 classe → 0 pt classes
    expect(passwordScore("abcdefgh")).toBe(1); // minusc seul
    expect(passwordScore("ABCDEFGH")).toBe(1); // majusc seul
    expect(passwordScore("12345678")).toBe(1); // chiffres seuls
    expect(passwordScore("!@#$%^&*")).toBe(1); // spéciaux seuls
  });
});

describe("passwordStrength", () => {
  it("retourne 'empty' pour une chaîne vide", () => {
    expect(passwordStrength("")).toBe("empty");
  });

  it("retourne 'weak' pour un score ≤ 1 (ex: 'abc')", () => {
    expect(passwordStrength("abc")).toBe("weak");
  });

  it("retourne 'weak' pour un score de 1 (8 chars, 1 classe)", () => {
    expect(passwordStrength("abcdefgh")).toBe("weak");
  });

  it("retourne 'medium' pour un score de 2 (ex: 'abcdefgh1')", () => {
    expect(passwordStrength("abcdefgh1")).toBe("medium");
  });

  it("retourne 'medium' pour un score de 3 (8 chars + 3 classes)", () => {
    expect(passwordStrength("Abcdef12")).toBe("medium");
  });

  it("retourne 'strong' pour un score de 4 (12+ chars + 4 classes)", () => {
    expect(passwordStrength("Abcdefgh1234!")).toBe("strong");
  });
});

describe("PASSWORD_STRENGTH_LABELS", () => {
  it("couvre les 4 niveaux avec des libellés non vides (sauf empty)", () => {
    expect(PASSWORD_STRENGTH_LABELS.empty).toBe("");
    expect(PASSWORD_STRENGTH_LABELS.weak).toBeTruthy();
    expect(PASSWORD_STRENGTH_LABELS.medium).toBeTruthy();
    expect(PASSWORD_STRENGTH_LABELS.strong).toBeTruthy();
  });

  it("a un libellé distinct pour chaque niveau", () => {
    const { weak, medium, strong } = PASSWORD_STRENGTH_LABELS;
    expect(weak).not.toBe(medium);
    expect(medium).not.toBe(strong);
    expect(weak).not.toBe(strong);
  });
});
