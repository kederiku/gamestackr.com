/** Tests unitaires pour les helpers de noms alternatifs (@gamestackr/utils).
 * Le helper est utilisé par `GameHero.tsx` (sous-titre "aka <original>") et
 * `SectionDetails.tsx` (section "Aussi connu sous"). */

import {
  type AlternativeName,
  getOriginalName,
  groupAlternativeNames,
  hasAnyAlternativeName,
  KIND_LABELS,
} from "@gamestackr/utils";
import { describe, expect, it } from "vitest";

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
  it("retourne null quand alternative_names est undefined (cas API legacy)", () => {
    expect(getOriginalName(undefined, "The Witcher 3")).toBeNull();
  });

  it("retourne null quand la liste est vide", () => {
    expect(getOriginalName([], "The Witcher 3")).toBeNull();
  });

  it("retourne null quand alternative_names est null (cas API rare)", () => {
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
    // Cas dégradé : si le name est déjà l'original, on ne doit rien afficher
    // (sinon "aka Hades" sous "Hades" → bruit visuel).
    const list: AlternativeName[] = [
      { name: "Hades", kind: "ORIGINAL", language: "en", comment: "" },
    ];
    expect(getOriginalName(list, "Hades")).toBeNull();
  });

  it("retourne le PREMIER ORIGINAL trouvé si plusieurs (cas exotique)", () => {
    // Le model côté Django interdit les doublons exacts via
    // unique_together(game, kind, language, name) mais autorise plusieurs
    // ORIGINAL si la langue diffère. On retourne le premier (ordre du queryset
    // — pas critique pour la sémantique du sous-titre H1 qui n'en affiche qu'un).
    const list: AlternativeName[] = [
      { name: "Wiedźmin", kind: "ORIGINAL", language: "pl", comment: "" },
      { name: "Witcher (DE)", kind: "ORIGINAL", language: "de", comment: "" },
    ];
    const result = getOriginalName(list, "The Witcher");
    expect(result?.name).toBe("Wiedźmin");
  });
});

describe("groupAlternativeNames", () => {
  it("retourne 4 buckets vides quand l'input est undefined", () => {
    const result = groupAlternativeNames(undefined);
    expect(result.aliases).toEqual([]);
    expect(result.localizations).toEqual([]);
    expect(result.historical).toEqual([]);
    expect(result.others).toEqual([]);
  });

  it("retourne 4 buckets vides quand l'input est null", () => {
    expect(groupAlternativeNames(null)).toEqual({
      aliases: [],
      localizations: [],
      historical: [],
      others: [],
    });
  });

  it("classe ALIAS dans aliases", () => {
    const list: AlternativeName[] = [
      { name: "BG3", kind: "ALIAS", language: "", comment: "" },
      { name: "RDR2", kind: "ALIAS", language: "", comment: "" },
    ];
    const result = groupAlternativeNames(list);
    expect(result.aliases).toHaveLength(2);
    expect(result.localizations).toHaveLength(0);
  });

  it("classe ORIGINAL, LOCALIZED et ROMANIZATION dans localizations", () => {
    const list: AlternativeName[] = [
      { name: "Wiedźmin", kind: "ORIGINAL", language: "pl", comment: "" },
      { name: "Pokémon Écarlate", kind: "LOCALIZED", language: "fr", comment: "" },
      { name: "Sukāretto", kind: "ROMANIZATION", language: "ja", comment: "" },
    ];
    const result = groupAlternativeNames(list);
    expect(result.localizations).toHaveLength(3);
    expect(result.aliases).toHaveLength(0);
    expect(result.historical).toHaveLength(0);
  });

  it("classe HISTORICAL dans historical", () => {
    const list: AlternativeName[] = [
      { name: "CS:GO", kind: "HISTORICAL", language: "", comment: "Avant le rebrand CS2" },
    ];
    const result = groupAlternativeNames(list);
    expect(result.historical).toHaveLength(1);
    expect(result.aliases).toHaveLength(0);
    expect(result.localizations).toHaveLength(0);
  });

  it("classe OTHER dans others", () => {
    const list: AlternativeName[] = [
      { name: "Nom Marketing", kind: "OTHER", language: "", comment: "Edition limitée" },
    ];
    const result = groupAlternativeNames(list);
    expect(result.others).toHaveLength(1);
    expect(result.localizations).toHaveLength(0);
    expect(result.aliases).toHaveLength(0);
    expect(result.historical).toHaveLength(0);
  });

  it("préserve l'ordre serveur à l'intérieur de chaque bucket", () => {
    // Important : le serveur renvoie les alias par Meta.ordering du modèle
    // (game, kind, language, name). Le frontend ne re-trie pas — on respecte
    // l'ordre envoyé pour rester déterministe.
    const list: AlternativeName[] = [
      { name: "ZZZ", kind: "ALIAS", language: "", comment: "" },
      { name: "AAA", kind: "ALIAS", language: "", comment: "" },
    ];
    const result = groupAlternativeNames(list);
    expect(result.aliases.map((a) => a.name)).toEqual(["ZZZ", "AAA"]);
  });
});

describe("hasAnyAlternativeName", () => {
  it("retourne false si les 4 buckets sont vides", () => {
    expect(
      hasAnyAlternativeName({ aliases: [], localizations: [], historical: [], others: [] }),
    ).toBe(false);
  });

  it("retourne true dès qu'au moins un bucket contient une entrée", () => {
    const alias: AlternativeName = { name: "BG3", kind: "ALIAS", language: "", comment: "" };
    expect(
      hasAnyAlternativeName({ aliases: [alias], localizations: [], historical: [], others: [] }),
    ).toBe(true);
    expect(
      hasAnyAlternativeName({ aliases: [], localizations: [alias], historical: [], others: [] }),
    ).toBe(true);
    expect(
      hasAnyAlternativeName({ aliases: [], localizations: [], historical: [alias], others: [] }),
    ).toBe(true);
    expect(
      hasAnyAlternativeName({ aliases: [], localizations: [], historical: [], others: [alias] }),
    ).toBe(true);
  });
});
