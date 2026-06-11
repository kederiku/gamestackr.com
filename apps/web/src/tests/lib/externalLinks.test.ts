/**
 * Tests EXTERNAL_LINK_LABELS (@gamestackr/utils) — exhaustivité sur l'enum
 * OpenAPI + libellés FR partagés web/mobile. Les icônes (web-only) restent
 * dans components/game-detail/externalLinks.ts.
 */

import { EXTERNAL_LINK_LABELS } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";
import { EXTERNAL_LINK_ICONS } from "@/components/game-detail/externalLinks";

describe("EXTERNAL_LINK_LABELS — enum complet", () => {
  it("mappe les 10 kinds canoniques", () => {
    expect(EXTERNAL_LINK_LABELS).toEqual({
      STEAM: "Steam",
      EPIC: "Epic Games",
      GOG: "GOG",
      NINTENDO: "Nintendo eShop",
      PLAYSTATION: "PlayStation Store",
      XBOX: "Xbox / Microsoft Store",
      WIKIPEDIA: "Wikipédia",
      IGDB: "IGDB",
      OFFICIAL: "Site officiel",
      OTHER: "Lien externe",
    });
  });

  it("reste aligné avec le mapping d'icônes web (mêmes clés)", () => {
    expect(Object.keys(EXTERNAL_LINK_ICONS).sort()).toEqual(
      Object.keys(EXTERNAL_LINK_LABELS).sort(),
    );
  });
});
