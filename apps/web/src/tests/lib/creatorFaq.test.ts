/** Tests buildCreatorFAQ — génération de la FAQ factuelle d'une fiche créateur. */

import { describe, expect, it } from "vitest";
import { buildCreatorFAQ } from "@/lib/creatorFaq";

describe("buildCreatorFAQ", () => {
  it("génère des Q/R factuelles depuis les stats du créateur", () => {
    const faq = buildCreatorFAQ({
      name: "Vykker",
      playlists_count: 12,
      videos_count: 340,
      unique_games_count: 8,
      total_duration_seconds: 3600 * 50,
    } as never);
    const questions = faq.map((f) => f.question);

    expect(questions.some((q) => /Combien de Let's Play/.test(q))).toBe(true);
    expect(questions.some((q) => /Combien de vidéos/.test(q))).toBe(true);
    expect(questions.some((q) => /combien de jeux/.test(q))).toBe(true);
    expect(questions.some((q) => /durée totale/.test(q))).toBe(true);

    const videosAnswer = faq.find((f) => /Combien de vidéos/.test(f.question))?.answer;
    expect(videosAnswer).toContain("340");
  });

  it("accorde le singulier quand une seule unité", () => {
    const faq = buildCreatorFAQ({
      name: "Solo",
      playlists_count: 1,
      videos_count: 1,
      unique_games_count: 1,
      total_duration_seconds: 0,
    } as never);
    const playlistAnswer = faq.find((f) => /Let's Play/.test(f.question))?.answer;
    expect(playlistAnswer).toContain("1 Let's Play référencé");
    expect(playlistAnswer).not.toContain("référencés");
  });

  it("retourne [] quand les stats sont nulles ou à zéro", () => {
    const faq = buildCreatorFAQ({
      name: "Vide",
      playlists_count: null,
      videos_count: 0,
      unique_games_count: null,
      total_duration_seconds: 0,
    } as never);
    expect(faq).toEqual([]);
  });

  it("n'émet que les entrées dont la stat est présente", () => {
    const faq = buildCreatorFAQ({
      name: "Partiel",
      playlists_count: 3,
      videos_count: null,
      unique_games_count: 0,
      total_duration_seconds: 0,
    } as never);
    expect(faq).toHaveLength(1);
    expect(faq[0]?.question).toMatch(/Combien de Let's Play/);
  });
});
