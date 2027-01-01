import { queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { HydrationBoundary } from "@tanstack/react-query";
import { useParams } from "react-router";
import { api } from "@/api/queries";
import { FranchiseHubPage } from "@/components/franchise/FranchiseHubPage";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/franchises.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type FranchiseDetail = components["schemas"]["FranchiseDetail"];

/** Loader — détail franchise + ses jeux (cascade), déshydratés pour le build. */
export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub<FranchiseDetail>(
    queryKeys.franchises.detail,
    queryKeys.games.byFranchise,
    "franchises",
    "franchise",
    params.slug,
  );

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
 * loader/meta ; layout dédié `FranchiseHubPage` (badge gradient + frise).
 */
function FranchiseHubContent() {
  const { slug } = useParams<{ slug: string }>();
  const { data: franchise, isLoading: isFranchiseLoading, isError } = api.useFranchise(slug);
  const {
    data: gamesData,
    isLoading: isGamesLoading,
    isError: isGamesError,
  } = api.useGamesByFranchise(franchise?.id);

  return (
    <FranchiseHubPage
      slug={slug ?? ""}
      franchise={franchise}
      games={gamesData?.results ?? []}
      isLoading={isFranchiseLoading || isGamesLoading}
      isError={isError}
      gamesError={isGamesError}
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
