import { queryKeys } from "@gamestackr/api-client";
import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary, useQueryClient } from "@tanstack/react-query";
import { PackageOpen } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { HomeRow } from "@/components/HomeRow";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { HomeHero } from "@/components/home/HomeHero";
import { RecentGames } from "@/components/home/RecentGames";
import { TrendingRow } from "@/components/home/TrendingRow";
import { QueryError } from "@/components/QueryError";
import { Skeleton, SkeletonCard } from "@/components/Skeleton";
import { useHomeStore } from "@/home/store";
import { prefetchHome } from "@/lib/routeData";
import { pageMeta } from "@/lib/routeMeta";
import { buildOrganizationSiteSchema, buildWebSiteSchema } from "@/lib/schemas";
import { useInfiniteScroll } from "@/lib/useInfiniteScroll";
import type { Route } from "./+types/home";

export function meta() {
  return pageMeta({
    title: "Accueil",
    description:
      "Découvre les Let's Play de creators YouTube sur des centaines de jeux : RPG, action, indé, classiques...",
    canonical: canonicalUrl("/"),
    jsonLd: [buildWebSiteSchema(), buildOrganizationSiteSchema()],
  });
}

/**
 * Loader — prefetch du hero featured (jeux récents + détail du 1ᵉʳ jeu) →
 * contenu réel + liens internes dans le HTML SSR (le crawler ne reçoit plus un
 * skeleton vide). Cf. `prefetchHome`. Les rows éditoriales (shuffle Zustand)
 * restent client.
 */
export const loader = () => prefetchHome();

export default function HomeRoute({ loaderData }: Route.ComponentProps) {
  return (
    <HydrationBoundary state={loaderData?.dehydratedState}>
      <HomeContent />
    </HydrationBoundary>
  );
}

function HomeContent() {
  const client = useQueryClient();
  const retryGames = () => {
    void client.refetchQueries({
      queryKey: queryKeys.games.all(),
      type: "active",
      predicate: (query) => query.state.status === "error",
    });
  };
  // Tags, genres, franchises et créateurs diversifient les sélections.
  // Le store mélange et limite (cf. MAX_*_ROWS) pour éviter de saturer la
  // queue avec un seul type. Les 3 endpoints sont indépendants et cachés
  // longtemps (catalog stale time), donc 4 requêtes parallèles.
  const sources = [
    api.useTags(),
    api.useGenres(),
    api.useFranchises(),
    api.useEligibleCreators(15),
  ] as const;
  const [{ data: tags }, { data: genres }, { data: franchises }, { data: creators }] = sources;
  const failed = sources.filter((source) => !source.data && (source.isError || source.isPaused));
  const rowOrder = useHomeStore((s) => s.rowOrder);
  const visibleCount = useHomeStore((s) => s.visibleCount);
  const generate = useHomeStore((s) => s.generate);
  const loadMore = useHomeStore((s) => s.loadMore);

  // Génère la queue dès que les 4 listes sont chargées (on tolère certaines
  // vides : un fresh seed peut ne pas avoir de franchises ni de creators
  // éligibles).
  useEffect(() => {
    if (!rowOrder && tags && genres && franchises && creators) {
      generate({ tags, genres, franchises, creators });
    }
  }, [rowOrder, tags, genres, franchises, creators, generate]);

  // Hook centralisé : callback ref qui s'attache pile au mount/unmount du
  // DOM node, évite la fenêtre de timing du sentinel rendu conditionnellement.
  const sentinelRef = useInfiniteScroll(loadMore);

  const selectionFailed = failed.length > 0 && !rowOrder?.length;
  const visibleRows = rowOrder?.slice(0, visibleCount) ?? [];

  return (
    <div className="mx-auto max-w-[1680px] pb-8">
      <div className="page-shell mb-7 pt-4 sm:mb-9 sm:pt-6">
        <HomeHero onRetry={selectionFailed ? undefined : retryGames} />
      </div>
      <ContinueWatching />
      <TrendingRow />
      <RecentGames />
      <div>
        {selectionFailed ? (
          <QueryError
            title="Erreur de chargement"
            description="Impossible de charger les sélections de jeux pour le moment."
            onRetry={() => {
              retryGames();
              for (const source of failed) void source.refetch();
            }}
          />
        ) : rowOrder === null ? (
          <HomeSkeleton />
        ) : rowOrder.length === 0 ? (
          // Empty state : aucune row à afficher (catalogue sans tag/genre/
          // franchise utilisable). Cas marginal — fresh seed sans data ou
          // erreur API silencieuse.
          <EmptyState
            icon={PackageOpen}
            title="Aucune sélection pour le moment"
            description="Retrouve les jeux disponibles dans le catalogue."
            action={
              <Link to="/browse" className="action-primary">
                Explorer le catalogue
              </Link>
            }
          />
        ) : (
          <>
            {visibleRows.map((row, idx) => (
              <HomeRow key={row.key} row={row} featured={idx === 0} />
            ))}
            <div ref={sentinelRef} aria-hidden className="h-1" />
          </>
        )}
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div role="status" aria-label="Chargement des sélections" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <section key={i} className="mb-7">
          <div className="mb-3 px-4 sm:px-6 lg:px-8">
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="flex gap-3 overflow-hidden px-4 sm:gap-4 sm:px-6 lg:px-8">
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <SkeletonCard key={j} className="w-[140px] shrink-0 sm:w-[160px]" />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
