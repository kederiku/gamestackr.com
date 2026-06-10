/**
 * Tests @gamestackr/utils pluralize — accord FR (0/1 → singulier, >1 →
 * pluriel), pluriel par défaut en "s", pluriel irrégulier explicite.
 */

import { pluralize } from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

describe("pluralize", () => {
  it("renvoie le singulier pour 0 (règle FR)", () => {
    expect(pluralize(0, "filtre")).toBe("filtre");
  });

  it("renvoie le singulier pour 1", () => {
    expect(pluralize(1, "filtre")).toBe("filtre");
  });

  it("renvoie le pluriel par défaut (singulier + 's') au-delà de 1", () => {
    expect(pluralize(2, "filtre")).toBe("filtres");
    expect(pluralize(42, "résultat")).toBe("résultats");
  });

  it("utilise le pluriel irrégulier explicite quand fourni", () => {
    expect(pluralize(3, "jeu", "jeux")).toBe("jeux");
  });

  it("garde le singulier à 1 même avec un pluriel explicite", () => {
    expect(pluralize(1, "jeu", "jeux")).toBe("jeu");
  });
});
