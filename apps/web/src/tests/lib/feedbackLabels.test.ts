/**
 * Tests @gamestackr/utils — REPORT_CATEGORIES_BY_TARGET, REPORT_CATEGORY_LABELS,
 * REPORT_TARGET_TITLES.
 *
 * REPORT_CATEGORIES_BY_TARGET est un miroir manuel de CATEGORIES_BY_TARGET côté API
 * (apps/api/apps/feedback/models.py). Ce test verrouille les valeurs exactes pour
 * détecter tout drift cross-langage TS ↔ Python.
 *
 * Note transverse : un test pytest côté apps/api/apps/feedback/tests/ devrait
 * figer les mêmes valeurs avec un commentaire renvoyant à ce fichier.
 */

import {
  REPORT_CATEGORIES_BY_TARGET,
  REPORT_CATEGORY_LABELS,
  REPORT_TARGET_TITLES,
} from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

// ---------------------------------------------------------------------------
// REPORT_CATEGORIES_BY_TARGET — verrouillage des valeurs exactes
// ---------------------------------------------------------------------------

describe("REPORT_CATEGORIES_BY_TARGET", () => {
  it("game : INCORRECT_INFO, MISSING_INFO, OTHER (miroir API)", () => {
    expect(REPORT_CATEGORIES_BY_TARGET.game).toEqual(["INCORRECT_INFO", "MISSING_INFO", "OTHER"]);
  });

  it("company : INCORRECT_INFO, MISSING_INFO, OTHER (miroir API)", () => {
    expect(REPORT_CATEGORIES_BY_TARGET.company).toEqual([
      "INCORRECT_INFO",
      "MISSING_INFO",
      "OTHER",
    ]);
  });

  it("video : VIDEO_BROKEN, VIDEO_UNAVAILABLE, OTHER (miroir API)", () => {
    expect(REPORT_CATEGORIES_BY_TARGET.video).toEqual([
      "VIDEO_BROKEN",
      "VIDEO_UNAVAILABLE",
      "OTHER",
    ]);
  });

  it("couvre les 3 cibles (game, company, video) — pas de cible oubliée", () => {
    expect(Object.keys(REPORT_CATEGORIES_BY_TARGET).sort()).toEqual(
      ["company", "game", "video"].sort(),
    );
  });
});

// ---------------------------------------------------------------------------
// REPORT_CATEGORY_LABELS — exhaustivité et libellés non vides
// ---------------------------------------------------------------------------

describe("REPORT_CATEGORY_LABELS", () => {
  it("toute catégorie listée dans REPORT_CATEGORIES_BY_TARGET a un libellé non vide", () => {
    const allCategories = new Set(Object.values(REPORT_CATEGORIES_BY_TARGET).flat());
    for (const category of allCategories) {
      expect(
        REPORT_CATEGORY_LABELS[category],
        `Libellé manquant pour la catégorie "${category}"`,
      ).toBeTruthy();
    }
  });

  it("INCORRECT_INFO a un libellé non vide", () => {
    expect(REPORT_CATEGORY_LABELS.INCORRECT_INFO).toBeTruthy();
  });

  it("MISSING_INFO a un libellé non vide", () => {
    expect(REPORT_CATEGORY_LABELS.MISSING_INFO).toBeTruthy();
  });

  it("VIDEO_BROKEN a un libellé non vide", () => {
    expect(REPORT_CATEGORY_LABELS.VIDEO_BROKEN).toBeTruthy();
  });

  it("VIDEO_UNAVAILABLE a un libellé non vide", () => {
    expect(REPORT_CATEGORY_LABELS.VIDEO_UNAVAILABLE).toBeTruthy();
  });

  it("OTHER a un libellé non vide", () => {
    expect(REPORT_CATEGORY_LABELS.OTHER).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// REPORT_TARGET_TITLES — exhaustivité
// ---------------------------------------------------------------------------

describe("REPORT_TARGET_TITLES", () => {
  it("couvre les 3 cibles : game, company, video", () => {
    expect(Object.keys(REPORT_TARGET_TITLES).sort()).toEqual(["company", "game", "video"].sort());
  });

  it("chaque cible a un titre non vide", () => {
    for (const [target, title] of Object.entries(REPORT_TARGET_TITLES)) {
      expect(title, `Titre manquant pour la cible "${target}"`).toBeTruthy();
    }
  });
});
