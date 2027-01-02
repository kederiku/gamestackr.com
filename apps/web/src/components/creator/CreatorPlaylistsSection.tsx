import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { X } from "lucide-react";
import { useMemo } from "react";
import { RetryNotice } from "@/components/LoadMore";
import { QueryError } from "@/components/QueryError";
import { Skeleton } from "@/components/Skeleton";
import { GameFilterAutocomplete } from "./playlists/GameFilterAutocomplete";
import { PlaylistInfiniteList } from "./playlists/PlaylistInfiniteList";
import { PlaylistSortToolbar, type SortKey } from "./playlists/PlaylistSortToolbar";

type Playlist = components["schemas"]["Playlist"];

// Ré-exporté : la route creators.$slug importe `SortKey` depuis ce module.
export type { SortKey };

interface CreatorPlaylistsSectionProps {
  /** Playlists déjà triées/filtrées côté serveur. */
  playlists: readonly Playlist[];
  isLoading?: boolean;
  loadingFilter?: boolean;
  onRetry?: () => void;
  onRetryGames?: () => void;
  /** Liste complète des jeux couverts par le créateur (servie par
   *  /v1/creators/<slug>/games/, indépendamment de la pagination). Index de
   *  l'autocomplete de filtrage. */
  uniqueGames: ReadonlyArray<{ id: number; name: string; slug: string }>;
  /** Cardinal total servi par l'API pour la query courante. */
  totalCount: number;
  /** État sort/filtre contrôlés depuis la route — pilotent la query. */
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  gameFilter: number | null;
  onGameFilterChange: (gameId: number | null) => void;
  /** Pagination infinie. */
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError?: boolean;
  onLoadMore: () => void;
}

/**
 * Section "Playlists" de la fiche créateur — orchestre tri + filtre + scroll
 * infini (tous server-driven, état dans la route). Composé de :
 * `PlaylistSortToolbar`, `GameFilterAutocomplete`, `PlaylistInfiniteList`.
 */
export function CreatorPlaylistsSection({
  playlists,
  isLoading = false,
  loadingFilter = false,
  onRetry,
  onRetryGames,
  uniqueGames,
  totalCount,
  sort,
  onSortChange,
  gameFilter,
  onGameFilterChange,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError = false,
  onLoadMore,
}: CreatorPlaylistsSectionProps) {
  const showCount = !isLoading && !onRetry;
  const activeGame = useMemo(
    () => (gameFilter !== null ? uniqueGames.find((g) => g.id === gameFilter) : null),
    [gameFilter, uniqueGames],
  );

  return (
    <section>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="h-display-lg">
          {showCount && totalCount === 1 ? "Playlist" : "Playlists"}{" "}
          {showCount && (
            <span className="ml-1 font-sans font-medium text-text-dim text-base tabular-nums tracking-normal">
              ({totalCount})
            </span>
          )}
        </h2>
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:w-auto">
          <PlaylistSortToolbar sort={sort} onSortChange={onSortChange} />
          {loadingFilter ? (
            <Skeleton className="h-12 w-full rounded-button md:w-80" />
          ) : uniqueGames.length > 1 ? (
            <GameFilterAutocomplete
              games={uniqueGames}
              value={gameFilter}
              onChange={onGameFilterChange}
            />
          ) : null}
        </div>
      </header>
      {onRetryGames && (
        <RetryNotice message="Impossible de charger le filtre par jeu." onRetry={onRetryGames} />
      )}
      {gameFilter !== null ? (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-button border border-accent-ring bg-accent-muted px-3 py-2">
          <p className="min-w-0 wrap-anywhere text-sm text-text">
            <span className="font-medium">{activeGame?.name ?? "Filtre par jeu actif"}</span>{" "}
            {showCount && (
              <span className="text-text-dim tabular-nums">
                · {totalCount} {pluralize(totalCount, "playlist")}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={() => onGameFilterChange(null)}
            className="action-secondary shrink-0 px-2"
          >
            <X size={12} strokeWidth={2.5} aria-hidden="true" />
            Retirer le filtre
          </button>
        </div>
      ) : null}

      {isLoading && playlists.length > 0 && (
        <p role="status" className="mb-3 text-sm text-text-muted">
          Mise à jour des playlists…
        </p>
      )}
      {onRetry ? (
        <QueryError title="Impossible de charger les playlists" onRetry={onRetry} />
      ) : isLoading && playlists.length === 0 ? (
        <div role="status" aria-label="Chargement des playlists" className="space-y-3">
          {/* Format 2:3 de la jaquette, rembourrage et bordure de PlaylistAccordion. */}
          <Skeleton className="h-[98px] w-full sm:h-[118px]" />
          {totalCount !== 1 && <Skeleton className="h-[98px] w-full sm:h-[118px]" />}
        </div>
      ) : (
        <PlaylistInfiniteList
          playlists={playlists}
          filtered={gameFilter !== null}
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          isFetchNextPageError={isFetchNextPageError}
          onLoadMore={onLoadMore}
        />
      )}
    </section>
  );
}
