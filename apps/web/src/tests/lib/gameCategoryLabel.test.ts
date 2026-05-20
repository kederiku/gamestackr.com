/**
 * Tests gameCategoryLabel + CATEGORY_LABELS_FR — enum complet + fallback.
 */

import { describe, expect, it } from "vitest";
import { CATEGORY_LABELS_FR, gameCategoryLabel } from "@/lib/gameCategoryLabels";

describe("gameCategoryLabel — enum complet", () => {
  it("mappe les 5 catégories canoniques", () => {
    expect(gameCategoryLabel("MAIN_GAME")).toBe("Jeu");
    expect(gameCategoryLabel("DLC")).toBe("DLC");
    expect(gameCategoryLabel("EXPANSION")).toBe("Extension");
    expect(gameCategoryLabel("REMAKE")).toBe("Remake");
    expect(gameCategoryLabel("COLLECTION")).toBe("Collection");
  });

  it("retourne '' pour null/undefined", () => {
    expect(gameCategoryLabel(null)).toBe("");
    expect(gameCategoryLabel(undefined)).toBe("");
  });

  it("fallback sur la valeur brute pour une catégorie inconnue", () => {
    // Cast pour bypasser le type union — simule une nouvelle catégorie
    // backend non encore mappée.
    expect(gameCategoryLabel("UNKNOWN_KIND" as never)).toBe("UNKNOWN_KIND");
  });

  it("exposes CATEGORY_LABELS_FR exhaustif", () => {
    expect(Object.keys(CATEGORY_LABELS_FR).length).toBe(5);
  });
});
