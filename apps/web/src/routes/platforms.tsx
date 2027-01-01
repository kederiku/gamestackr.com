import { catalogLists } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { api } from "@/api/queries";
import { PlatformsIndexPage } from "@/components/PlatformsIndexPage";
import { prefetchList } from "@/lib/routeData";
import { taxonomyIndexMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/platforms";

export const loader = () => prefetchList(catalogLists.platforms);

/** Head SSR : CollectionPage + ItemList (liens hubs) + BreadcrumbList. */
export function meta({ data }: Route.MetaArgs) {
  return taxonomyIndexMeta({ taxonomyKind: "platforms", items: data?.items ?? [] });
}

/**
 * Page d'index des plateformes `/platforms` — wrapper data + délégation page.
 *
 * WHY : page groupée par constructeur (vs A-Z plat) — le rendu vit dans
 *   `PlatformsIndexPage` (components/), pattern jumeau de `/studios` et
 *   `/franchises`. Le head (title/canonical/JSON-LD) est rendu côté serveur
 *   via le `meta` export ci-dessus ; le corps est hydraté depuis le loader.
 * DEPS : `api.usePlatforms()` (TanStack Query, cache long).
 */
function PlatformsIndexContent() {
  const { data, isLoading, isError, refetch } = api.usePlatforms();
  return (
    <PlatformsIndexPage items={data} isLoading={isLoading} isError={isError} onRetry={refetch} />
  );
}

export default function PlatformsIndexRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <PlatformsIndexContent />
    </HydrationBoundary>
  );
}
