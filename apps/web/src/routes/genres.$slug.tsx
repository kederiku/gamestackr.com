import { taxonomyHubs } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";
import { genreIcon } from "@/lib/genreIcon";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/genres.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub(taxonomyHubs.genres, params.slug);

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
  const {
    data: genre,
    isLoading: isGenreLoading,
    isError,
    isPaused,
    error,
    refetch,
  } = api.useGenre(slug);
  const gamesQuery = api.useGamesByGenre(genre?.id);

  return (
    <TaxonomyHubPage
      icon={genreIcon(slug ?? "")}
      taxonomyKind="genres"
      name={genre?.name}
      description={genre?.description}
      gamesCount={genre?.games_count}
      gamesQuery={gamesQuery}
      isLoading={isGenreLoading}
      isError={isError || isPaused}
      onRetry={error instanceof ApiError && error.status === 404 ? undefined : refetch}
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
