import { catalogLists } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { api } from "@/api/queries";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";
import { prefetchList } from "@/lib/routeData";
import { taxonomyIndexMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/tags";

export const loader = () => prefetchList(catalogLists.tags);

/** Head au build : CollectionPage + ItemList (liens vers les hubs) + Breadcrumb. */
export function meta({ data }: Route.MetaArgs) {
  return taxonomyIndexMeta({ taxonomyKind: "tags", items: data?.items ?? [] });
}

/**
 * Page d'index des tags `/tags` — wrapper data + délégation au composant
 * générique `TaxonomyIndexPage`. Prérendue au build (head + ItemList + pills).
 */
function TagsIndexContent() {
  const { data, isLoading, isError, refetch } = api.useTags();
  return (
    <TaxonomyIndexPage
      taxonomyKind="tags"
      items={data}
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
    />
  );
}

export default function TagsIndexRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <TagsIndexContent />
    </HydrationBoundary>
  );
}
