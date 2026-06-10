import type { Franchise } from "@gamestackr/api-client";
import { queryKeys } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { api } from "@/api/queries";
import { FranchisesIndexPage } from "@/components/FranchisesIndexPage";
import { prefetchList } from "@/lib/routeData";
import { taxonomyIndexMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/franchises";

/** Loader — liste complète des franchises (toutes pages), déshydratée pour le SSR. */
export const loader = () =>
  prefetchList<Franchise>(queryKeys.franchises.all(), "/v1/franchises/?ordering=name");

/** Head SSR : CollectionPage + ItemList (liens hubs) + BreadcrumbList. */
export function meta({ data }: Route.MetaArgs) {
  return taxonomyIndexMeta({ taxonomyKind: "franchises", items: data?.items ?? [] });
}

/**
 * Page d'index des franchises `/franchises` — wrapper data + délégation page riche.
 *
 * WHY : page éditoriale dédiée (hero + top par games_count + liste A-Z) qui
 *   remplace le rendu pills générique `TaxonomyIndexPage` — pattern jumeau
 *   de `/studios`. Le head (title/canonical/JSON-LD) est rendu côté serveur via
 *   le `meta` export ci-dessus ; le corps est hydraté depuis le loader.
 * DEPS : `api.useFranchises()` (TanStack Query, cache long catalog).
 */
function FranchisesIndexContent() {
  const { data, isLoading, isError } = api.useFranchises();
  return <FranchisesIndexPage items={data} isLoading={isLoading} isError={isError} />;
}

export default function FranchisesIndexRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <FranchisesIndexContent />
    </HydrationBoundary>
  );
}
