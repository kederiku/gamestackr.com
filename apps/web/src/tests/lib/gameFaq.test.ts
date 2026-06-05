/** Tests buildGameFAQ — génération de la FAQ factuelle d'une fiche jeu. */

import { describe, expect, it } from "vitest";
import { buildGameFAQ } from "@/lib/gameFaq";
import { buildFAQPageSchema } from "@/lib/schemas";

describe("buildGameFAQ", () => {
  it("génère des Q/R factuelles depuis les données du jeu", () => {
    const game = {
      name: "Hollow Knight",
      first_release_year: 2017,
      releases: [
        { release_date: "2017-02-24", platform: { name: "PC" } },
        { release_date: "2018-06-12", platform: { name: "Switch" } },
      ],
      companies: [
        { role: "DEVELOPER", company: { name: "Team Cherry" } },
        { role: "PUBLISHER", company: { name: "Team Cherry" } },
      ],
      genres: [{ name: "Metroidvania" }],
      age_ratings: [{ age_rating: { label: "PEGI 12" } }],
    };
    const faq = buildGameFAQ(game as never);
    const questions = faq.map((f) => f.question);

    expect(questions.some((q) => /Quand est sorti/.test(q))).toBe(true);
    expect(questions.some((q) => /plateformes/.test(q))).toBe(true);
    expect(questions.some((q) => /développé/.test(q))).toBe(true);
    // Dev == publisher → pas de question "édité" (évite la redondance).
    expect(questions.some((q) => /édité/.test(q))).toBe(false);

    const platformsAnswer = faq.find((f) => /plateformes/.test(f.question))?.answer;
    expect(platformsAnswer).toContain("PC et Switch");
  });

  it("retombe sur l'année si aucune date de release précise", () => {
    const faq = buildGameFAQ({
      name: "X",
      first_release_year: 1999,
      releases: [],
      companies: [],
      genres: [],
      age_ratings: [],
    } as never);
    expect(faq.some((f) => /En quelle année/.test(f.question) && /1999/.test(f.answer))).toBe(true);
  });

  it("retourne [] si aucune donnée exploitable", () => {
    const faq = buildGameFAQ({
      name: "X",
      first_release_year: null,
      releases: [],
      companies: [],
      genres: [],
      age_ratings: [],
    } as never);
    expect(faq).toEqual([]);
  });

  it("buildFAQPageSchema mappe les Q/R en FAQPage", () => {
    const schema = buildFAQPageSchema([{ question: "Q ?", answer: "R." }]);
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(1);
    expect(schema.mainEntity[0]?.acceptedAnswer.text).toBe("R.");
  });
});
