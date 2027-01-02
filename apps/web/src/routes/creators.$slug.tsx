import { ApiError, queryKeys } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary } from "@tanstack/react-query";
import { PackageX } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "@/api/queries";
import { type BreadcrumbItem, Breadcrumbs } from "@/components/Breadcrumbs";
import { CreatorHero } from "@/components/creator/CreatorHero";
import {
  CreatorPlaylistsSection,
  type SortKey,
} from "@/components/creator/CreatorPlaylistsSection";
import { CreatorStatBanner } from "@/components/creator/CreatorStatBanner";
import { DetailFAQ } from "@/components/DetailFAQ";
import { EmptyState } from "@/components/EmptyState";
import { RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { Skeleton } from "@/components/Skeleton";
import { buildCreatorFAQ } from "@/lib/creatorFaq";
import { prefetchDetail } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildBreadcrumbList, buildFAQPageSchema, buildPersonSchema } from "@/lib/schemas";
import type { Route } from "./+types/creators.$slug";

export { publicCacheHeaders as headers } from "@/lib/routeHeaders";

type Creator = components["schemas"]["Creator"];

/** Loader — prefetch le créateur au build + déshydrate (cf. games.$slug). */
export const loader = ({ params }: Route.LoaderArgs) =>
  prefetchDetail<Creator>(queryKeys.creators.detail, "creators", params.slug);

/** Head au build : Person + BreadcrumbList JSON-LD. */
export function meta({ data }: Route.MetaArgs) {
  const creator = data?.data;
  if (!creator) {
    return pageMeta({
      title: "Créateur introuvable",
      description: "Ce créateur n'existe pas ou a été retiré.",
    });
  }
  const canonical = canonicalUrl(`/creators/${creator.slug}`);
  const faq = buildCreatorFAQ(creator);
  return pageMeta({
    title: creator.name,
    description: `Les Let's Play de ${creator.name} sur Gamestackr.`,
    canonical,
    ogImage: creator.avatar_url ?? undefined,
    ogType: "article",
    jsonLd: [
      buildPersonSchema(creator, canonical),
      buildBreadcrumbList([
        { name: "Accueil", path: "/" },
        { name: creator.name, path: `/creators/${creator.slug}` },
      ]),
      // FAQPage uniquement si on a des Q/R (cohérent avec le bloc visible).
      ...(faq.length > 0 ? [buildFAQPageSchema(faq)] : []),
    ],
  });
}

/** Mapping SortKey UI → string `?ordering=` du PlaylistViewSet.
 *  - "recent"   : tri default backend, on n'envoie rien (le default = -created_at)
 *  - "alpha"    : par nom du jeu (game__name) — tie-breaker name côté backend
 *  - "duration" : par durée totale cumulée décroissante
 */
function sortToOrdering(sort: SortKey): string | undefined {
  switch (sort) {
    case "alpha":
      return "game__name";
    case "duration":
      return "-total_duration_seconds";
    default:
      return undefined;
  }
}

/**
 * Page créateur — fiche d'un YouTuber + ses playlists Let's Play.
 *
 * WHY : valorise les creators couverts par l'app — hero (avatar + bio +
 *   stats) puis liste de leurs playlists avec sort + filtre par jeu. Le
 *   tri et le filtre paramètrent la requête backend (pas un slice client),
 *   donc lifted ici pour passer à la query.
 * STRUCTURE :
 *   - Head SEO (Person + BreadcrumbList + FAQPage JSON-LD) émis côté serveur
 *     via le `meta` export de la route
 *   - Breadcrumbs
 *   - CreatorHero (avatar + nom + bio + CTA YouTube)
 *   - CreatorPlaylistsSection (sort/filtre/scroll infini, mode contrôlé)
 *   - Empty state si aucune playlist (basé sur stat backend `playlists_count`)
 * DEPS :
 *   - `api.useCreator(slug)` + `api.useCreatorGames(slug)` (index complet pour autocomplete)
 *   - `api.usePlaylistsByCreatorInfinite(creatorId, { ordering, gameId })`
 */
function CreatorContent() {
  const { slug } = useParams<{ slug: string }>();
  const {
    data: creator,
    isLoading,
    error,
    isRefetchError,
    isFetching,
    refetch,
  } = api.useCreator(slug);

  // Sort + filtre lifted ici parce qu'ils paramètrent la requête backend.
  // L'UI (toggle sort + autocomplete) vit dans CreatorPlaylistsSection en
  // mode contrôlé.
  const [sort, setSort] = useState<SortKey>("recent");
  const [gameFilter, setGameFilter] = useState<number | null>(null);

  // Le compteur peut être inconnu. Seul un zéro explicite dispense du chargement.
  const hasPlaylists = creator?.playlists_count !== 0;
  const {
    data: playlistsData,
    isPlaceholderData,
    isPaused: isPlaylistsPaused,
    isRefetchError: isPlaylistsRefetchError,
    isFetching: isFetchingPlaylists,
    isError: isPlaylistsError,
    isFetchNextPageError,
    refetch: refetchPlaylists,
    isLoading: isPlaylistsLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = api.usePlaylistsByCreatorInfinite(hasPlaylists ? creator?.id : undefined, {
    ordering: sortToOrdering(sort),
    gameId: gameFilter,
  });

  // Index complet des jeux couverts par le créateur — endpoint dédié
  // (non paginé) pour que l'autocomplete connaisse tous les jeux même si
  // les playlists correspondantes ne sont pas encore chargées.
  // Le compteur et l’index portent sur les mêmes playlists visibles.
  // Un compteur absent laisse la possibilité de découvrir plusieurs jeux.
  const gameCount = creator?.unique_games_count;
  const needsFilter = hasPlaylists && (gameCount == null || gameCount > 1 || gameFilter !== null);
  const {
    data: creatorGames,
    isLoading: loadingGames,
    isError: gamesError,
    isPaused: gamesPaused,
    refetch: refetchGames,
  } = api.useCreatorGames(needsFilter ? creator?.slug : undefined);
  const uniqueGames = useMemo(
    () =>
      (creatorGames ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        slug: g.slug ?? "",
      })),
    [creatorGames],
  );

  const playlists = useMemo(
    () => playlistsData?.pages.flatMap((p) => p.results) ?? [],
    [playlistsData],
  );
  // `count` = total servi par DRF pour la query courante (donc tient
  // compte du filtre `?game=`). Le header "Playlists (N)" affiche ce
  // total — quand un filtre est actif, c'est le total *filtré* (ce que
  // le banner reflète déjà).
  const totalCount =
    playlistsData?.pages[0]?.count ??
    (gameFilter === null ? creator?.playlists_count : undefined) ??
    playlists.length;

  const empty =
    !hasPlaylists ||
    (gameFilter === null && playlistsData && !isPlaceholderData && totalCount === 0);

  if (isLoading) {
    return <CreatorSkeleton />;
  }

  if (!creator) {
    if (slug && !(error instanceof ApiError && error.status === 404)) {
      return (
        <QueryError
          title="Impossible de charger la fiche du créateur"
          onRetry={refetch}
          fullHeight
        />
      );
    }

    return (
      <EmptyState
        icon={PackageX}
        title="Créateur introuvable"
        description="Ce créateur n'existe pas ou a été retiré."
        action={
          <Link to="/browse" className="action-secondary">
            Explorer le catalogue
          </Link>
        }
        fullHeight
      />
    );
  }

  const breadcrumbs: BreadcrumbItem[] = [{ name: "Accueil", path: "/" }, { name: creator.name }];

  return (
    <div className="page-shell pb-12">
      {/* Head + JSON-LD (Person + BreadcrumbList) émis au build via `meta`. */}
      <Breadcrumbs items={breadcrumbs} />
      {isRefetchError && !isFetching && (
        <RetryNotice message="Impossible d’actualiser la fiche du créateur." onRetry={refetch} />
      )}

      <CreatorHero creator={creator} />
      <CreatorStatBanner creator={creator} />
      {/* Section "Playlists" : sort/filtre/scroll infini server-driven. */}
      <div className="mt-6 sm:mt-8">
        {isPlaylistsRefetchError && !isFetchingPlaylists && (
          <RetryNotice
            message="Impossible d’actualiser les playlists."
            onRetry={refetchPlaylists}
          />
        )}
        {empty ? (
          <EmptyState
            icon={PackageX}
            title="Aucune playlist"
            description="Aucune playlist de ce créateur n’est encore référencée."
            action={
              <Link to="/browse" className="action-secondary">
                Explorer le catalogue
              </Link>
            }
          />
        ) : (
          <CreatorPlaylistsSection
            isLoading={isPlaylistsLoading || isPlaceholderData}
            onRetry={
              (isPlaylistsError || isPlaylistsPaused) && !playlistsData
                ? refetchPlaylists
                : undefined
            }
            onRetryGames={(gamesError || gamesPaused) && !creatorGames ? refetchGames : undefined}
            playlists={playlists}
            uniqueGames={uniqueGames}
            loadingFilter={loadingGames && gameCount != null && gameCount > 1}
            totalCount={totalCount}
            sort={sort}
            onSortChange={setSort}
            gameFilter={gameFilter}
            onGameFilterChange={setGameFilter}
            hasNextPage={!isPlaceholderData && Boolean(hasNextPage)}
            isFetchingNextPage={isFetchingNextPage}
            isFetchNextPageError={isFetchNextPageError}
            onLoadMore={() => void fetchNextPage({ cancelRefetch: false })}
          />
        )}
      </div>

      {/* FAQ factuelle (stats créateur) — doit refléter le FAQPage JSON-LD du
       *  `meta`. `null` si le créateur n'a pas de stats (pas de FAQ vide). */}
      <DetailFAQ id="creator-faq-title" items={buildCreatorFAQ(creator)} />
    </div>
  );
}

function CreatorSkeleton() {
  return (
    <div className="page-shell py-6" role="status" aria-label="Chargement de la fiche du créateur">
      <Skeleton className="h-6 w-44" />
      <div className="flex items-center gap-4 py-6 sm:gap-6">
        <Skeleton className="size-20 shrink-0 rounded-full sm:size-[104px]" />
        <Skeleton className="h-14 w-1/2" />
      </div>
      <Skeleton className="h-24 w-full" />
      {/* Playlists skeleton */}
      <div className="mt-10 space-y-3">
        <Skeleton className="mb-3 h-7 w-32" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-card" />
        ))}
      </div>
    </div>
  );
}

/** Route créateur — hydrate le cache du loader puis rend le contenu. */
export default function CreatorRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <CreatorContent key={loaderData?.data?.slug} />
    </HydrationBoundary>
  );
}
