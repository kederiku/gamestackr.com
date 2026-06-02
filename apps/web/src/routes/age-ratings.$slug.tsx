import { useParams } from "react-router";
import { useAgeRating, useGamesByAgeRating } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

/**
 * Page hub d'une classification d'âge `/age-ratings/:slug` — fiche rating + jeux.
 *
 * WHY : page indexable par slug (ex: `/age-ratings/pegi-18`,
 *   `/age-ratings/esrb-mature`). Utile pour les parents qui filtrent par
 *   classification (recherches type "jeux PEGI 7 pour enfant" ou "jeux
 *   ESRB Mature") et pour le SEO maillage interne. Particularité du UX :
 *   le `label` du rating contient déjà le code (ex: "PEGI 18", "Mature 17+"),
 *   donc on n'ajoute PAS l'organisme dans le H1 (sinon "PEGI · PEGI 18"
 *   duplique). On met l'organisme + count en subtitle ("PEGI · 52 jeux").
 * STRUCTURE :
 *   - Cascade `useAgeRating(slug)` → `useGamesByAgeRating(rating.id)`
 *   - Synthèse `subtitleParts[]` : `organization.code` (PEGI/ESRB/USK/CERO)
 *     + count jeux pluralisé
 *   - Délégation à `TaxonomyHubPage` avec `name = rating.label` (label
 *     complet) et subtitle synthétisé
 * DEPS : `useAgeRating`, `useGamesByAgeRating` (TanStack), composant
 *   générique `TaxonomyHubPage`.
 */
export default function AgeRatingHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: rating, isLoading: isRatingLoading, isError } = useAgeRating(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = useGamesByAgeRating(rating?.id);

  // H1 = label complet (ex: "PEGI 18", "Mature 17+"), subtitle = organisme
  // + compteur ("PEGI · 52 jeux"). L'organisme préfixe le label dans certains
  // affichages backend mais le label DRF le contient déjà ; on évite la
  // duplication en mettant l'organisme uniquement en sous-titre.
  const subtitleParts: string[] = [];
  if (rating?.organization) subtitleParts.push(rating.organization.code);
  if (rating?.games_count !== undefined) {
    subtitleParts.push(`${rating.games_count} jeu${rating.games_count > 1 ? "x" : ""}`);
  }

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="age-ratings"
      name={rating?.label}
      description={rating?.description}
      subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined}
      gamesCount={rating?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isRatingLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
    />
  );
}
