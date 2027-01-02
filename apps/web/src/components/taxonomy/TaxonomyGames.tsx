import {
  type Game,
  gamesInfiniteQuery,
  hasSlug,
  type PaginatedGames,
  queryKeys,
} from "@gamestackr/api-client";
import { pluralize } from "@gamestackr/utils";
import { type UseQueryResult, useInfiniteQuery } from "@tanstack/react-query";
import { ChevronDown, Loader2, PackageX } from "lucide-react";
import { useEffect, useId, useMemo, useRef } from "react";
import { Link } from "react-router";
import { apiFetch } from "@/api/client";
import type { BrowseViewMode } from "@/components/browse/ViewModeToggle";
import { EmptyState } from "@/components/EmptyState";
import { GameResults, GameResultsSkeleton } from "@/components/GameResults";
import { QueryError } from "@/components/QueryError";

export type TaxonomyGamesQuery = Pick<
  UseQueryResult<PaginatedGames>,
  "data" | "isLoading" | "isError" | "refetch"
> & { isPaused?: boolean };

interface TaxonomyGamesProps {
  query: TaxonomyGamesQuery;
  total?: number;
  emptyDescription: string;
  viewMode?: BrowseViewMode;
  onClearFilters?: () => void;
  visibleGames?: (Game & { slug: string })[];
}

export function TaxonomyGames({
  query,
  total,
  emptyDescription,
  viewMode,
  onClearFilters,
  visibleGames,
}: TaxonomyGamesProps) {
  if (query.isLoading)
    return <GameResultsSkeleton viewMode={viewMode} count={total || undefined} />;
  if ((query.isError || query.isPaused) && !query.data)
    return (
      <QueryError
        title={query.isPaused ? "Connexion interrompue" : "Erreur de chargement"}
        description={
          query.isPaused
            ? "Vérifie ta connexion pour charger les jeux."
            : "Impossible de récupérer les jeux pour l’instant."
        }
        onRetry={query.refetch}
      />
    );

  const games = query.data?.results ?? [];
  if (query.data?.next)
    return (
      <PaginatedGamesGrid
        key={query.data.next}
        viewMode={viewMode}
        first={games}
        next={query.data.next}
        total={total}
      />
    );

  const gamesWithSlug = visibleGames ?? games.filter(hasSlug);
  if (!gamesWithSlug.length)
    return (
      <EmptyState
        icon={PackageX}
        title={onClearFilters ? "Aucun jeu trouvé" : "Aucun jeu pour le moment"}
        description={
          onClearFilters ? "Modifie ta recherche ou efface les filtres." : emptyDescription
        }
        action={
          onClearFilters ? (
            <button type="button" className="action-secondary" onClick={onClearFilters}>
              Effacer les filtres
            </button>
          ) : (
            <Link to="/browse" className="action-secondary">
              Explorer le catalogue
            </Link>
          )
        }
      />
    );

  return (
    <GameResults
      viewMode={viewMode}
      coverSource={visibleGames ? games : undefined}
      games={gamesWithSlug}
    />
  );
}

function PaginatedGamesGrid({
  first,
  next,
  total,
  viewMode,
}: {
  first: Game[];
  next: string;
  viewMode?: BrowseViewMode;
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
        <GameResults viewMode={viewMode} games={games} />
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
