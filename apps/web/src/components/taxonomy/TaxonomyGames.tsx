import {
  type Game,
  gamesInfiniteQuery,
  hasSlug,
  type PaginatedGames,
  queryKeys,
} from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { type UseQueryResult, useInfiniteQuery } from "@tanstack/react-query";
import { ChevronDown, Loader2, PackageX, ServerCrash } from "lucide-react";
import { useEffect, useId, useMemo, useRef } from "react";
import { apiFetch } from "@/api/client";
import { EmptyState } from "@/components/EmptyState";
import { GameResults } from "@/components/GameResults";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export type TaxonomyGamesQuery = Pick<
  UseQueryResult<PaginatedGames>,
  "data" | "isLoading" | "isError" | "refetch"
>;

interface TaxonomyGamesProps {
  query: TaxonomyGamesQuery;
  total?: number;
  emptyDescription: string;
}

export function TaxonomyGames({ query, total, emptyDescription }: TaxonomyGamesProps) {
  if (query.isLoading)
    return <LoadingSpinner className="mx-auto my-12" label="Chargement des jeux" />;

  if (query.isError && !query.data)
    return (
      <EmptyState
        icon={ServerCrash}
        title="Erreur de chargement"
        description="Impossible de récupérer les jeux pour l'instant."
        action={
          <button type="button" className="action-secondary" onClick={() => void query.refetch()}>
            Réessayer
          </button>
        }
      />
    );
  const games = query.data?.results ?? [];
  if (query.data?.next)
    return <PaginatedGamesGrid first={games} next={query.data.next} total={total} />;

  const gamesWithSlug = games.filter(hasSlug);
  if (!gamesWithSlug.length)
    return (
      <EmptyState icon={PackageX} title="Aucun jeu pour le moment" description={emptyDescription} />
    );

  return <GameResults games={gamesWithSlug} />;
}

function PaginatedGamesGrid({
  first,
  next,
  total,
}: {
  first: Game[];
  next: string;
  total?: number;
}) {
  // La première page reste dans le cache du loader. Le curseur fourni par
  // l’API inclut le filtre de la fiche (même age_rating) et le tri.
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } =
    useInfiniteQuery({
      ...gamesInfiniteQuery(apiFetch, {}),
      queryKey: queryKeys.games.infinite(next),
      initialPageParam: next,
      enabled: false,
    });
  const games = useMemo(
    () => first.concat(data?.pages.flatMap((page) => page.results) ?? []).filter(hasSlug),
    [first, data],
  );
  const gridId = useId();
  const grid = useRef<HTMLDivElement>(null);
  const focusIndex = useRef<number | null>(null);
  useEffect(() => {
    const index = focusIndex.current;
    if (index === null || isFetchingNextPage) return;
    focusIndex.current = null;
    if (games.length > index) grid.current?.querySelectorAll("a")[index]?.focus();
  }, [games.length, isFetchingNextPage]);

  const canLoadMore = !data || hasNextPage;
  const showTotal =
    total != null && total > 0 && (canLoadMore ? total > games.length : total === games.length);
  return (
    <>
      <div id={gridId} ref={grid}>
        <GameResults games={games} />
      </div>
      <div className="mt-8 flex flex-col items-center gap-3">
        <p role="status" className="text-meta">
          {games.length} {pluralize(games.length, "jeu", "jeux")}
          {showTotal ? ` sur ${total}` : ""}
        </p>
        {showTotal && (
          <progress
            aria-hidden="true"
            className="h-1 w-44 overflow-hidden rounded-full bg-bg-divider accent-accent [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-bg-divider [&::-webkit-progress-value]:bg-accent"
            value={games.length}
            max={total}
          />
        )}
        {isFetchNextPageError && !isFetchingNextPage && (
          <p role="alert" className="text-sm text-status-error">
            Impossible de charger la suite.
          </p>
        )}
        {canLoadMore && (
          <button
            type="button"
            className="action-secondary aria-disabled:cursor-wait aria-disabled:opacity-50"
            aria-controls={gridId}
            aria-disabled={isFetchingNextPage}
            aria-busy={isFetchingNextPage}
            onBlur={() => {
              focusIndex.current = null;
            }}
            onClick={(event) => {
              if (isFetchingNextPage) return;
              // Une activation clavier reprend la tabulation au premier nouvel élément.
              focusIndex.current = event.detail === 0 ? games.length : null;
              void fetchNextPage({ cancelRefetch: false });
            }}
          >
            {isFetchNextPageError ? "Réessayer" : "Voir plus de jeux"}
            {isFetchingNextPage ? (
              <Loader2 className="motion-safe:animate-spin" size={18} aria-hidden="true" />
            ) : (
              !isFetchNextPageError && <ChevronDown size={18} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    </>
  );
}
