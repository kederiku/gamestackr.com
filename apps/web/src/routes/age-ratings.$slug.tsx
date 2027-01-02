import { taxonomyHubs } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { HydrationBoundary } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useParams } from "react-router";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/age-ratings.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub(taxonomyHubs.ageRatings, params.slug);

/** Head au build : CollectionPage + ItemList + BreadcrumbList JSON-LD. */
export function meta({ data, params }: Route.MetaArgs) {
  const r = data?.taxonomy;
  return taxonomyHubMeta({
    taxonomyKind: "age-ratings",
    slug: params.slug,
    // Nom = `label` complet (ex. "PEGI 18"), pas un champ `name`.
    name: r?.label,
    description: r?.description,
    gamesCount: r?.games_count,
    games: data?.games ?? [],
  });
}

/**
 * Page hub d'une classification d'âge `/age-ratings/:slug`. Prérendue au build
 * via loader/meta. H1 = label complet ; subtitle = organisme + compteur.
 */
function AgeRatingHubContent() {
  const { slug } = useParams<{ slug: string }>();
  const {
    data: rating,
    isLoading: isRatingLoading,
    isError,
    isPaused,
    error,
    refetch,
  } = api.useAgeRating(slug);
  const gamesQuery = api.useGamesByAgeRating(rating?.id);

  const subtitleParts: string[] = [];
  if (rating?.organization) subtitleParts.push(rating.organization.code);
  if (rating?.games_count !== undefined) {
    subtitleParts.push(`${rating.games_count} ${pluralize(rating.games_count, "jeu", "jeux")}`);
  }

  return (
    <TaxonomyHubPage
      icon={ShieldCheck}
      taxonomyKind="age-ratings"
      name={rating?.label}
      description={rating?.description}
      subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined}
      gamesCount={rating?.games_count}
      gamesQuery={gamesQuery}
      isLoading={isRatingLoading}
      isError={isError || isPaused}
      onRetry={error instanceof ApiError && error.status === 404 ? undefined : refetch}
    />
  );
}

export default function AgeRatingHubRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <AgeRatingHubContent />
    </HydrationBoundary>
  );
}
