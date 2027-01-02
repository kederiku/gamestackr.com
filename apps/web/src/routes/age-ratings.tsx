import { catalogLists } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { api } from "@/api/queries";
import { AgeRatingsIndexPage } from "@/components/AgeRatingsIndexPage";
import { prefetchList } from "@/lib/routeData";
import { taxonomyIndexMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/age-ratings";

export const loader = () => prefetchList(catalogLists.ageRatings);

/** Head SSR : CollectionPage + ItemList (liens hubs) + BreadcrumbList. */
export function meta({ data }: Route.MetaArgs) {
  return taxonomyIndexMeta({ taxonomyKind: "age-ratings", items: data?.items ?? [] });
}

/**
 * Page d'index des classifications `/age-ratings` — wrapper data + délégation.
 *
 * WHY : page groupée par organisme (vs A-Z plat) — le rendu vit dans
 *   `AgeRatingsIndexPage` (components/), pattern jumeau de `/platforms`.
 *   Le head (title/canonical/JSON-LD) est rendu côté serveur via le `meta`
 *   export ci-dessus ; le corps est hydraté depuis le loader.
 * DEPS : `api.useAgeRatings()` (TanStack Query, cache long).
 */
function AgeRatingsIndexContent() {
  const { data, isLoading, isError, refetch } = api.useAgeRatings();
  return (
    <AgeRatingsIndexPage items={data} isLoading={isLoading} isError={isError} onRetry={refetch} />
  );
}

export default function AgeRatingsIndexRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <AgeRatingsIndexContent />
    </HydrationBoundary>
  );
}
