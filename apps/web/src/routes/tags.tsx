import type { Tag } from "@gamestackr/api-client";
import { queryKeys } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { api } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";
import { prefetchList } from "@/lib/routeData";
import { taxonomyIndexMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/tags";

/** Loader — liste complète des tags (toutes pages), déshydratée pour le build. */
export const loader = () => prefetchList<Tag>(queryKeys.tags.all(), "/v1/tags/?ordering=name");

/** Head au build : CollectionPage + ItemList (liens vers les hubs) + Breadcrumb. */
export function meta({ data }: Route.MetaArgs) {
  return taxonomyIndexMeta({ taxonomyKind: "tags", items: data?.items ?? [] });
}

/**
 * Page d'index des tags `/tags` — wrapper data + délégation au composant
 * générique `TaxonomyIndexPage`. Prérendue au build (head + ItemList + pills).
 */
function TagsIndexContent() {
  const { data, isLoading, isError } = api.useTags();
  return (
    <TaxonomyIndexPage taxonomyKind="tags" items={data} isLoading={isLoading} isError={isError} />
  );
}

export default function TagsIndexRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <TagsIndexContent />
    </HydrationBoundary>
  );
}
