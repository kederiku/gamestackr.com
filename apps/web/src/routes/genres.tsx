import { useGenres } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

/**
 * Page d'index des genres `/genres` — wrapper data + délégation au composant générique.
 *
 * WHY : layout générique pills (alpha plat, vue dense). Pas de groupement
 *   custom pour les genres (Action, RPG, Strategy, Adventure… — l'alpha
 *   plat marche bien car les genres sont peu nombreux ~20-30 et leur nom
 *   est court). Différence avec `/studios` (vue riche A-Z + logos), avec
 *   `/platforms` (groupage par constructeur), avec `/age-ratings`
 *   (groupage par organisme).
 * STRUCTURE : route minimale → fetch via `useGenres()` → délégation à
 *   `TaxonomyIndexPage` avec `taxonomyKind="genres"` qui gère le rendu,
 *   les Structured Data, les Breadcrumbs, le loading/error state.
 * DEPS : `useGenres()` (TanStack Query, cache long catalog), composant
 *   `TaxonomyIndexPage` (génériques /genres + /franchises + /tags).
 */
export default function GenresIndexRoute() {
  const { data, isLoading, isError } = useGenres();
  return (
    <TaxonomyIndexPage
      taxonomyKind="genres"
      items={data}
      isLoading={isLoading}
      isError={isError}
    />
  );
}
