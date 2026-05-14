/** Tests unitaires pour `lib/alternativeNames.ts`. Mirror du fichier
 * `apps/web/src/tests/alternative-names.test.ts` — duplication assumée tant
 * que le helper n'est pas dans un package partagé. */

import {
  type AlternativeName,
  getOriginalName,
  KIND_LABELS,
} from "@/lib/alternativeNames";

describe("KIND_LABELS", () => {
  it("expose un libellé FR pour chacun des 5 kinds du backend", () => {
    expect(KIND_LABELS.ORIGINAL).toBe("Nom original");
    expect(KIND_LABELS.LOCALIZED).toBe("Localisation");
    expect(KIND_LABELS.ROMANIZATION).toBe("Romanisation");
    expect(KIND_LABELS.ALIAS).toBe("Alias");
    expect(KIND_LABELS.HISTORICAL).toBe("Ancien titre");
  });
});

describe("getOriginalName", () => {
  it("retourne null quand alternative_names est undefined", () => {
    expect(getOriginalName(undefined, "The Witcher 3")).toBeNull();
  });

  it("retourne null quand la liste est vide", () => {
    expect(getOriginalName([], "The Witcher 3")).toBeNull();
  });

  it("retourne null quand alternative_names est null", () => {
    expect(getOriginalName(null, "The Witcher 3")).toBeNull();
  });

  it("retourne null quand aucun kind=ORIGINAL", () => {
    const list: AlternativeName[] = [
      { name: "TW3", kind: "ALIAS", language: "", comment: "" },
      { name: "Wiedźmin 3", kind: "LOCALIZED", language: "pl", comment: "" },
    ];
    expect(getOriginalName(list, "The Witcher 3: Wild Hunt")).toBeNull();
  });

  it("retourne l'entrée ORIGINAL quand elle diffère du name principal", () => {
    const list: AlternativeName[] = [
      {
        name: "Wiedźmin 3: Dziki Gon",
        kind: "ORIGINAL",
        language: "pl",
        comment: "Titre polonais original",
      },
      { name: "TW3", kind: "ALIAS", language: "", comment: "" },
    ];
    const result = getOriginalName(list, "The Witcher 3: Wild Hunt");
    expect(result).not.toBeNull();
    expect(result?.name).toBe("Wiedźmin 3: Dziki Gon");
    expect(result?.language).toBe("pl");
  });

  it("retourne null quand l'ORIGINAL est identique au name principal", () => {
    // Évite "aka Hades" sous "Hades" → bruit visuel.
    const list: AlternativeName[] = [
      { name: "Hades", kind: "ORIGINAL", language: "en", comment: "" },
    ];
    expect(getOriginalName(list, "Hades")).toBeNull();
  });

  it("retourne le PREMIER ORIGINAL trouvé si plusieurs", () => {
    const list: AlternativeName[] = [
      { name: "Wiedźmin", kind: "ORIGINAL", language: "pl", comment: "" },
      { name: "Witcher (DE)", kind: "ORIGINAL", language: "de", comment: "" },
    ];
    const result = getOriginalName(list, "The Witcher");
    expect(result?.name).toBe("Wiedźmin");
  });
});
