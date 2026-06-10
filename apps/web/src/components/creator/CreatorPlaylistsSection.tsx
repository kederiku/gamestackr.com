import type { components } from "@gamestackr/api-types";
import { pluralize } from "@gamestackr/utils";
import { X } from "lucide-react";
import { useMemo } from "react";
import { GameFilterAutocomplete } from "./playlists/GameFilterAutocomplete";
import { PlaylistInfiniteList } from "./playlists/PlaylistInfiniteList";
import { PlaylistSortToolbar, type SortKey } from "./playlists/PlaylistSortToolbar";

type Playlist = components["schemas"]["Playlist"];

// Ré-exporté : la route creators.$slug importe `SortKey` depuis ce module.
export type { SortKey };

interface CreatorPlaylistsSectionProps {
  /** Playlists déjà triées/filtrées côté serveur. */
  playlists: readonly Playlist[];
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
  onLoadMore: () => void;
}

/**
 * Section "Playlists" de la fiche créateur — orchestre tri + filtre + scroll
 * infini (tous server-driven, état dans la route). Composé de :
 * `PlaylistSortToolbar`, `GameFilterAutocomplete`, `PlaylistInfiniteList`.
 */
export function CreatorPlaylistsSection({
  playlists,
  uniqueGames,
  totalCount,
  sort,
  onSortChange,
  gameFilter,
  onGameFilterChange,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: CreatorPlaylistsSectionProps) {
  const activeGame = useMemo(
    () => (gameFilter !== null ? uniqueGames.find((g) => g.id === gameFilter) : null),
    [gameFilter, uniqueGames],
  );

  return (
    <section>
      <header className="mb-4">
        <h2 className="font-semibold text-text text-2xl tracking-tight">
          Playlists{" "}
          <span className="ml-1 font-normal text-text-dim text-base tabular-nums">
            ({totalCount})
          </span>
        </h2>
      </header>

      {/* Toolbar : sort + search autocomplete (empilés mobile, alignés desktop). */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PlaylistSortToolbar sort={sort} onSortChange={onSortChange} />
        {uniqueGames.length > 1 ? (
          <GameFilterAutocomplete
            games={uniqueGames}
            value={gameFilter}
            onChange={onGameFilterChange}
          />
        ) : null}
      </div>

      {/* Banner "Filtré actif". */}
      {activeGame ? (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-button border border-accent-to/30 bg-accent-to/5 px-3 py-2">
          <p className="min-w-0 text-sm text-text">
            <span className="text-text-dim">Filtré :</span>{" "}
            <span className="font-medium">{activeGame.name}</span>{" "}
            <span className="text-text-dim tabular-nums">
              · {totalCount} {pluralize(totalCount, "playlist")}
            </span>
          </p>
          <button
            type="button"
            onClick={() => onGameFilterChange(null)}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-pill px-2 font-medium text-text-muted text-xs transition-colors hover:bg-bg-chip-active hover:text-text"
            aria-label="Retirer le filtre"
          >
            <X size={12} strokeWidth={2.5} aria-hidden="true" />
            Tout afficher
          </button>
        </div>
      ) : null}

      <PlaylistInfiniteList
        playlists={playlists}
        activeGameName={activeGame?.name ?? null}
        onClearFilter={() => onGameFilterChange(null)}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </section>
  );
}
