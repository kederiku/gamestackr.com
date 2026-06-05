import type { components } from "@gamestackr/api-types";

type GameDetail = components["schemas"]["GameDetail"];

export interface FaqItem {
  question: string;
  answer: string;
}

/** Joint une liste en français : "a, b et c". */
function listFr(items: string[]): string {
  const uniq = Array.from(new Set(items.filter(Boolean)));
  if (uniq.length <= 1) return uniq[0] ?? "";
  return `${uniq.slice(0, -1).join(", ")} et ${uniq[uniq.length - 1]}`;
}

/** Date ISO → "10 décembre 2020" (fr-FR). Retourne null si invalide. */
function formatDateFr(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(d);
}

/**
 * Génère une FAQ factuelle à partir des données du jeu (date, plateformes,
 * studio, éditeur, genre, classification). Le rendu (composant + FAQPage JSON-LD)
 * est ENSUITE prérendu au build → contenu Q/R que les LLM citent particulièrement
 * bien (un des plus forts signaux d'« answer engine »). On ne produit que les
 * entrées dont la donnée est présente (pas de Q/R vides).
 */
export function buildGameFAQ(game: GameDetail): FaqItem[] {
  const name = game.name;
  const faq: FaqItem[] = [];

  // Date de sortie : 1re release datée, sinon first_release_year.
  const earliest = (game.releases ?? [])
    .map((r) => r.release_date)
    .filter((d): d is string => Boolean(d))
    .sort()[0];
  const when = earliest ? formatDateFr(earliest) : null;
  if (when) {
    faq.push({ question: `Quand est sorti ${name} ?`, answer: `${name} est sorti le ${when}.` });
  } else if (game.first_release_year) {
    faq.push({
      question: `En quelle année est sorti ${name} ?`,
      answer: `${name} est sorti en ${game.first_release_year}.`,
    });
  }

  const platforms = (game.releases ?? [])
    .map((r) => r.platform?.name)
    .filter((n): n is string => Boolean(n));
  if (platforms.length > 0) {
    faq.push({
      question: `Sur quelles plateformes jouer à ${name} ?`,
      answer: `${name} est disponible sur ${listFr(platforms)}.`,
    });
  }

  const developers = (game.companies ?? [])
    .filter((c) => c.role === "DEVELOPER")
    .map((c) => c.company.name);
  if (developers.length > 0) {
    faq.push({
      question: `Qui a développé ${name} ?`,
      answer: `${name} a été développé par ${listFr(developers)}.`,
    });
  }

  const publishers = (game.companies ?? [])
    .filter((c) => c.role === "PUBLISHER")
    .map((c) => c.company.name);
  const samePublisher =
    publishers.length > 0 &&
    publishers.every((p) => developers.includes(p)) &&
    developers.every((d) => publishers.includes(d));
  if (publishers.length > 0 && !samePublisher) {
    faq.push({
      question: `Qui a édité ${name} ?`,
      answer: `${name} a été édité par ${listFr(publishers)}.`,
    });
  }

  const genres = (game.genres ?? []).map((g) => g.name);
  if (genres.length > 0) {
    faq.push({
      question: `Quel type de jeu est ${name} ?`,
      answer: `${name} est un jeu de ${listFr(genres).toLowerCase()}.`,
    });
  }

  const ratings = (game.age_ratings ?? []).map((r) => r.age_rating.label).filter(Boolean);
  if (ratings.length > 0) {
    faq.push({
      question: `Quelle est la classification d'âge de ${name} ?`,
      answer: `${name} est classé ${listFr(ratings)}.`,
    });
  }

  return faq;
}
