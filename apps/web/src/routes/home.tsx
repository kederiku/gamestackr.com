import { queryKeys } from "@gamestackr/api-client";
import { canonicalUrl } from "@gamestackr/constants";
import { HydrationBoundary, useQueryClient } from "@tanstack/react-query";
import { PackageOpen } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { Carousel } from "@/components/Carousel";
import { EmptyState } from "@/components/EmptyState";
import { HomeRow } from "@/components/HomeRow";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { HomeHero } from "@/components/home/HomeHero";
import { LazyHomeRow } from "@/components/home/LazyHomeRow";
import { RecentGames } from "@/components/home/RecentGames";
import { TrendingRow } from "@/components/home/TrendingRow";
import { QueryError } from "@/components/QueryError";
import { Skeleton } from "@/components/Skeleton";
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
  const [selectionFailed, setSelectionFailed] = useState(false);
  const retryGames = () => {
    void client.refetchQueries({
      queryKey: queryKeys.games.all(),
      type: "active",
      predicate: (query) => query.state.status === "error",
    });
  };

  return (
    <div className="mx-auto max-w-[1680px] pb-8">
      <div className="page-shell mb-7 pt-4 sm:mb-9 sm:pt-6">
        <HomeHero onRetry={selectionFailed ? undefined : retryGames} />
      </div>
      <ContinueWatching />
      <TrendingRow />
      <RecentGames />
      <div>
        <Selections retryGames={retryGames} onFailureChange={setSelectionFailed} />
      </div>
    </div>
  );
}

interface SelectionProps {
  retryGames: () => void;
  onFailureChange: (failed: boolean) => void;
}

function Selections(props: SelectionProps) {
  const rowOrder = useHomeStore((s) => s.rowOrder);
  const visibleCount = useHomeStore((s) => s.visibleCount);
  const loadMore = useHomeStore((s) => s.loadMore);
  const sentinelRef = useInfiniteScroll(loadMore);

  if (rowOrder === null) return <SelectionSources {...props} />;
  if (!rowOrder.length) {
    return (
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
    );
  }
  return (
    <>
      {rowOrder.slice(0, visibleCount).map((row, idx) => (
        <HomeRow key={row.key} row={row} featured={idx === 0} />
      ))}
      {visibleCount < rowOrder.length && <div ref={sentinelRef} aria-hidden className="h-1" />}
    </>
  );
}

// Ces quatre listes paginées ne servent qu’au tirage initial de la session.
// Un retour à l’accueil peut conserver l’ordre après expiration du cache API.
function SelectionSources({ retryGames, onFailureChange }: SelectionProps) {
  const sources = [
    api.useTags(),
    api.useGenres(),
    api.useFranchises(),
    api.useEligibleCreators(15),
  ] as const;
  const [{ data: tags }, { data: genres }, { data: franchises }, { data: creators }] = sources;
  const failed = sources.filter((source) => !source.data && (source.isError || source.isPaused));
  const generate = useHomeStore((s) => s.generate);

  // Un seul bouton Réessayer si le panorama et les sélections ont échoué.
  useEffect(() => {
    onFailureChange(failed.length > 0);
  }, [failed.length, onFailureChange]);

  useEffect(() => {
    if (tags && genres && franchises && creators) {
      generate({ tags, genres, franchises, creators });
    }
  }, [tags, genres, franchises, creators, generate]);

  if (!failed.length) return <HomeSkeleton />;
  return (
    <QueryError
      title="Erreur de chargement"
      description="Impossible de charger les sélections de jeux pour le moment."
      onRetry={() => {
        retryGames();
        for (const source of failed) void source.refetch();
      }}
    />
  );
}

const HomeSkeleton = memo(function HomeSkeleton() {
  return (
    <div role="status" aria-label="Chargement des sélections" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <LazyHomeRow key={i}>
          <section className="mb-9">
            <div className="page-shell mb-1 flex min-h-11 items-center">
              <Skeleton className="h-5 w-40" />
            </div>
            <Carousel games={[]} isLoading />
          </section>
        </LazyHomeRow>
      ))}
    </div>
  );
});
