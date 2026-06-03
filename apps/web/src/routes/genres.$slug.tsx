import { useParams } from "react-router";
import { useGamesByGenre, useGenre } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";

/**
 * Page hub d'un genre `/genres/:slug` — fiche genre + jeux associés.
 *
 * WHY : page indexable par slug pour le maillage SEO interne (1 page par
 *   genre : `/genres/rpg`, `/genres/action`, `/genres/strategy`, etc.).
 *   Permet aux bots Google de trouver tous les jeux d'un genre depuis
 *   1 URL canonique. Wrapper data autour de `TaxonomyHubPage` (composant
 *   générique partagé par /genres, /franchises, /tags, /platforms,
 *   /age-ratings).
 * STRUCTURE :
 *   - `useParams<{ slug: string }>()` extrait le slug de l'URL
 *   - `useGenre(slug)` fetch le genre (nom + description + count)
 *   - `useGamesByGenre(genre?.id)` fetch les jeux (cascade, déclenche après
 *     que le genre soit résolu — id depuis le genre)
 *   - Délégation à `TaxonomyHubPage` avec `taxonomyKind="genres"`
 * DEPS : `useGenre`, `useGamesByGenre` (TanStack), composant générique
 *   `TaxonomyHubPage`, `useParams` react-router.
 */
export default function GenreHubRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { data: genre, isLoading: isGenreLoading, isError } = useGenre(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = useGamesByGenre(genre?.id);

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="genres"
      name={genre?.name}
      description={genre?.description}
      gamesCount={genre?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isGenreLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
    />
  );
}
