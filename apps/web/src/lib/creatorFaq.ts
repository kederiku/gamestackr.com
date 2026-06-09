import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import type { FaqItem } from "@/lib/gameFaq";

type Creator = components["schemas"]["Creator"];

/**
 * Génère une FAQ factuelle d'un créateur à partir de ses stats agrégées
 * (playlists, vidéos, jeux couverts, durée totale — cf. CreatorSerializer
 * annoté côté API). Le rendu (composant `CreatorFAQ` + FAQPage JSON-LD) est
 * prérendu au build : contenu Q/R que les answer-engines citent particulièrement
 * bien pour les requêtes « qui est <créateur> » / « combien de vidéos ». On ne
 * produit que les entrées dont la stat est présente (> 0) — pas de Q/R vide.
 *
 * NB : les stats sont `null` hors de l'action `retrieve` (cf. CreatorSerializer) ;
 * la garde `> 0` couvre donc aussi le cas `null`.
 */
export function buildCreatorFAQ(creator: Creator): FaqItem[] {
  const name = creator.name;
  const faq: FaqItem[] = [];

  if (creator.playlists_count && creator.playlists_count > 0) {
    const n = creator.playlists_count;
    faq.push({
      question: `Combien de Let's Play de ${name} sont disponibles sur Gamestackr ?`,
      answer: `${name} a ${n} ${n > 1 ? "Let's Play référencés" : "Let's Play référencé"} sur Gamestackr.`,
    });
  }

  if (creator.videos_count && creator.videos_count > 0) {
    const n = creator.videos_count;
    faq.push({
      question: `Combien de vidéos de ${name} peut-on regarder ?`,
      answer: `On peut regarder ${n} ${n > 1 ? "vidéos" : "vidéo"} de ${name} sur Gamestackr.`,
    });
  }

  if (creator.unique_games_count && creator.unique_games_count > 0) {
    const n = creator.unique_games_count;
    faq.push({
      question: `Sur combien de jeux ${name} a-t-il publié des Let's Play ?`,
      answer: `${name} couvre ${n} ${n > 1 ? "jeux" : "jeu"} en Let's Play sur Gamestackr.`,
    });
  }

  if (creator.total_duration_seconds && creator.total_duration_seconds > 0) {
    faq.push({
      question: `Quelle est la durée totale de gameplay de ${name} ?`,
      answer: `Les Let's Play de ${name} totalisent ${formatDurationLong(
        creator.total_duration_seconds,
      )} de gameplay.`,
    });
  }

  return faq;
}
