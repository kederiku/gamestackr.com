import { taxonomyHubs } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { Tag } from "lucide-react";
import { useParams } from "react-router";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/tags.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub(taxonomyHubs.tags, params.slug);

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
  const {
    data: tag,
    isLoading: isTagLoading,
    isError,
    isPaused,
    error,
    refetch,
  } = api.useTag(slug);
  const gamesQuery = api.useGamesByTag(tag?.id);

  return (
    <TaxonomyHubPage
      icon={Tag}
      taxonomyKind="tags"
      name={tag?.name}
      description={tag?.description}
      gamesCount={tag?.games_count}
      gamesQuery={gamesQuery}
      isLoading={isTagLoading}
      isError={isError || isPaused}
      onRetry={error instanceof ApiError && error.status === 404 ? undefined : refetch}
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
