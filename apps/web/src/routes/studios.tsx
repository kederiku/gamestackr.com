import type { Company } from "@gamestackr/api-client";
import { queryKeys } from "@gamestackr/api-client";
import { HydrationBoundary } from "@tanstack/react-query";
import { api } from "@/api/queries";
import { StudiosIndexPage } from "@/components/StudiosIndexPage";
import { prefetchList } from "@/lib/routeData";
import { taxonomyIndexMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/studios";

/** Loader — studios (Companies avec ≥1 jeu), déshydraté pour le SSR. Même
 *  queryKey/URL que `useStudios` → l'hydratation est synchrone. */
export const loader = () =>
  prefetchList<Company>(
    queryKeys.companies.withGames(),
    "/v1/companies/?has_games=true&ordering=name",
  );

/** Head SSR : CollectionPage + ItemList (liens hubs) + BreadcrumbList. */
export function meta({ data }: Route.MetaArgs) {
  return taxonomyIndexMeta({ taxonomyKind: "studios", items: data?.items ?? [] });
}

/**
 * Page d'index des studios — vue éditoriale "top + A-Z".
 *
 * WHY : layout distinct des autres taxonomies (genres/franchises/tags) — les
 *   studios méritent une vue plus riche (logos, pays, années). `useStudios` =
 *   `useCompanies` filtré `has_games=true` côté API. Le head est rendu côté
 *   serveur via le `meta` export ; le corps est hydraté depuis le loader.
 * DEPS : `api.useStudios()` (TanStack Query).
 */
function StudiosIndexContent() {
  const { data, isLoading, isError } = api.useStudios();
  return <StudiosIndexPage items={data} isLoading={isLoading} isError={isError} />;
}

export default function StudiosIndexRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <StudiosIndexContent />
    </HydrationBoundary>
  );
}
