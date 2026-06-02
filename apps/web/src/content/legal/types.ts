/**
 * Modèle de contenu des pages légales (confidentialité, mentions, CGU, cookies).
 *
 * WHY : on structure le contenu en sections typées (avec `id` explicite) plutôt
 *   qu'en un seul blob Markdown, pour maîtriser les ancres (#youtube, #droits,
 *   #cookies référencées ailleurs dans l'app) et générer un sommaire fiable.
 *   Le corps de chaque section reste du Markdown (paragraphes, listes, gras,
 *   liens) rendu par <LegalDocument>.
 */

export interface LegalSection {
  /** Ancre stable de la section (slug) — sert d'`id` HTML + cible des liens. */
  id: string;
  heading: string;
  /** Corps Markdown de la section. */
  body: string;
}

export interface LegalDoc {
  /** Chemin de la route (doit matcher LEGAL_PATHS de @gamestackr/constants). */
  slug: string;
  title: string;
  /** Meta description (SEO) — ces pages sont indexables. */
  description: string;
  /** Date de dernière mise à jour (ISO `YYYY-MM-DD`). */
  updatedAt: string;
  /** Paragraphe d'introduction optionnel (Markdown), rendu avant le sommaire. */
  intro?: string;
  sections: LegalSection[];
}
