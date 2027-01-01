import { queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { HydrationBoundary } from "@tanstack/react-query";
import { useParams } from "react-router";
import { api } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/genres.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type GenreDetail = components["schemas"]["GenreDetail"];

/** Loader — détail genre + ses jeux (cascade), déshydratés pour le prerender. */
export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub<GenreDetail>(
    queryKeys.genres.detail,
    queryKeys.games.byGenre,
    "genres",
    "genre",
    params.slug,
  );

/** Head au build : CollectionPage + ItemList + BreadcrumbList JSON-LD. */
export function meta({ data, params }: Route.MetaArgs) {
  const g = data?.taxonomy;
  return taxonomyHubMeta({
    taxonomyKind: "genres",
    slug: params.slug,
    name: g?.name,
    description: g?.description,
    gamesCount: g?.games_count,
    games: data?.games ?? [],
  });
}

/**
 * Page hub d'un genre `/genres/:slug` — fiche genre + jeux associés.
 *
 * WHY : page indexable par slug pour le maillage SEO interne (1 page par genre).
 *   Prérendue au build (head + JSON-LD + grille) via loader/meta ci-dessus ;
 *   wrapper data autour de `TaxonomyHubPage` (composant générique partagé).
 * DEPS : `useGenre`, `useGamesByGenre` (lisent le cache hydraté), `TaxonomyHubPage`.
 */
function GenreHubContent() {
  const { slug } = useParams<{ slug: string }>();
  const { data: genre, isLoading: isGenreLoading, isError } = api.useGenre(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = api.useGamesByGenre(genre?.id);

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

export default function GenreHubRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <GenreHubContent />
    </HydrationBoundary>
  );
}
