import { HydrationBoundary, useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ApiError, apiFetch } from "@/api/client";
import { api } from "@/api/queries";
import { FranchiseHubPage } from "@/components/franchise/FranchiseHubPage";
import { franchiseHub } from "@/lib/franchiseHub";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/franchises.$slug";

export { revalidateCatalogDetail as shouldRevalidate } from "@/lib/revalidateCatalogDetail";
export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub(franchiseHub, params.slug);

/** Head au build : CollectionPage + ItemList + BreadcrumbList JSON-LD. */
export function meta({ data, params }: Route.MetaArgs) {
  const f = data?.taxonomy;
  return taxonomyHubMeta({
    taxonomyKind: "franchises",
    slug: params.slug,
    name: f?.name,
    description: f?.description,
    gamesCount: f?.games_count,
    games: data?.games ?? [],
  });
}

/**
 * Page hub d'une franchise `/franchises/:slug`. Prérendue au build via
 * loader/meta ; layout dédié `FranchiseHubPage`.
 */
function FranchiseHubContent() {
  const { slug } = useParams<{ slug: string }>();
  const {
    data: franchise,
    isLoading: isFranchiseLoading,
    isError,
    isPaused,
    error,
    refetch,
  } = api.useFranchise(slug);
  const gamesQuery = useQuery({
    ...franchiseHub.games(apiFetch, franchise?.id),
    enabled: franchise?.id != null,
  });

  return (
    <FranchiseHubPage
      slug={slug ?? ""}
      franchise={franchise}
      gamesQuery={gamesQuery}
      isLoading={isFranchiseLoading}
      isError={isError || isPaused}
      onRetry={error instanceof ApiError && error.status === 404 ? undefined : refetch}
    />
  );
}

export default function FranchiseHubRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <FranchiseHubContent />
    </HydrationBoundary>
  );
}
