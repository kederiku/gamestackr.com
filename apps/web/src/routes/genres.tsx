import type { Genre } from "@gamestackr/api-client";
import { queryKeys } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { api } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";
import { prefetchList } from "@/lib/routeData";
import { taxonomyIndexMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/genres";

/** Loader — liste complète des genres (toutes pages), déshydratée pour le build. */
export const loader = () =>
  prefetchList<Genre>(queryKeys.genres.all(), "/v1/genres/?ordering=name");

/** Head au build : CollectionPage + ItemList (liens vers les hubs) + Breadcrumb. */
export function meta({ data }: Route.MetaArgs) {
  return taxonomyIndexMeta({ taxonomyKind: "genres", items: data?.items ?? [] });
}

/**
 * Page d'index des genres `/genres` — wrapper data + délégation au composant
 * générique `TaxonomyIndexPage`. Prérendue au build (head + ItemList + pills).
 */
function GenresIndexContent() {
  const { data, isLoading, isError } = api.useGenres();
  return (
    <TaxonomyIndexPage taxonomyKind="genres" items={data} isLoading={isLoading} isError={isError} />
  );
}

export default function GenresIndexRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <GenresIndexContent />
    </HydrationBoundary>
  );
}
