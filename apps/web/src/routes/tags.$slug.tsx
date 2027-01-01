import { queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { HydrationBoundary } from "@tanstack/react-query";
import { useParams } from "react-router";
import { api } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/tags.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type TagDetail = components["schemas"]["TagDetail"];

/** Loader — détail tag + ses jeux (cascade), déshydratés pour le prerender. */
export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub<TagDetail>(
    queryKeys.tags.detail,
    queryKeys.games.byTag,
    "tags",
    "tag",
    params.slug,
  );

/** Head au build : CollectionPage + ItemList + BreadcrumbList JSON-LD. */
export function meta({ data, params }: Route.MetaArgs) {
  const t = data?.taxonomy;
  return taxonomyHubMeta({
    taxonomyKind: "tags",
    slug: params.slug,
    name: t?.name,
    description: t?.description,
    gamesCount: t?.games_count,
    games: data?.games ?? [],
  });
}

/**
 * Page hub d'un tag `/tags/:slug` — fiche tag + jeux associés (long-tail SEO).
 * Prérendue au build via loader/meta ; wrapper data autour de `TaxonomyHubPage`.
 */
function TagHubContent() {
  const { slug } = useParams<{ slug: string }>();
  const { data: tag, isLoading: isTagLoading, isError } = api.useTag(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = api.useGamesByTag(tag?.id);

  return (
    <TaxonomyHubPage
      slug={slug ?? ""}
      taxonomyKind="tags"
      name={tag?.name}
      description={tag?.description}
      gamesCount={tag?.games_count}
      games={gamesData?.results ?? []}
      isLoading={isTagLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
    />
  );
}

export default function TagHubRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <TagHubContent />
    </HydrationBoundary>
  );
}
