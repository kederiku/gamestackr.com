import { taxonomyHubs } from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { HydrationBoundary } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { TaxonomyHubPage } from "@/components/TaxonomyHubPage";
import { platformIcon } from "@/lib/platformIcon";
import { prefetchTaxonomyHub } from "@/lib/routeData";
import { taxonomyHubMeta } from "@/lib/taxonomyHub";
import type { Route } from "./+types/platforms.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchTaxonomyHub(taxonomyHubs.platforms, params.slug);

/** Head au build : CollectionPage + ItemList + BreadcrumbList JSON-LD. */
export function meta({ data, params }: Route.MetaArgs) {
  const p = data?.taxonomy;
  return taxonomyHubMeta({
    taxonomyKind: "platforms",
    slug: params.slug,
    name: p?.name,
    // Pas de champ description sur Platform → fallback générique géré par le helper.
    gamesCount: p?.games_count,
    games: data?.games ?? [],
  });
}

/**
 * Page hub d'une plateforme `/platforms/:slug`. Prérendue au build via
 * loader/meta. Particularité : pas de `description` sur Platform → on synthétise
 * un `subtitle` factuel (constructeur · année · nb de jeux) pour l'affichage.
 */
function PlatformHubContent() {
  const { slug } = useParams<{ slug: string }>();
  const {
    data: platform,
    isLoading: isPlatformLoading,
    isError,
    isPaused,
    error,
    refetch,
  } = api.usePlatform(slug);
  const gamesQuery = api.useGamesByPlatform(platform?.id);

  // Subtitle riche : constructeur + année. Décrit la plateforme sans dépendre
  // d'une description manuelle (pas de champ `description` sur Platform).
  const subtitleParts: string[] = [];
  if (platform?.manufacturer) subtitleParts.push(platform.manufacturer.name);
  if (platform?.release_year) subtitleParts.push(`sortie ${platform.release_year}`);
  if (platform?.games_count !== undefined) {
    subtitleParts.push(`${platform.games_count} ${pluralize(platform.games_count, "jeu", "jeux")}`);
  }

  return (
    <TaxonomyHubPage
      icon={platformIcon(slug ?? "")}
      taxonomyKind="platforms"
      name={platform?.name}
      subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined}
      gamesCount={platform?.games_count}
      gamesQuery={gamesQuery}
      isLoading={isPlatformLoading}
      isError={isError || isPaused}
      onRetry={error instanceof ApiError && error.status === 404 ? undefined : refetch}
    />
  );
}

export default function PlatformHubRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <PlatformHubContent />
    </HydrationBoundary>
  );
}
