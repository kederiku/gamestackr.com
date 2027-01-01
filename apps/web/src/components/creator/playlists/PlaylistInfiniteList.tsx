import type { components } from "@gamestackr/api-types";
import { SearchX, X } from "lucide-react";
import { LoadMore } from "@/components/LoadMore";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";

type Playlist = components["schemas"]["Playlist"];

interface PlaylistInfiniteListProps {
  playlists: readonly Playlist[];
  /** Nom du jeu filtré (null si aucun filtre) — pilote la copie de l'empty state. */
  activeGameName: string | null;
  onClearFilter: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError?: boolean;
  onLoadMore: () => void;
}

/**
 * Liste de playlists en scroll infini (IntersectionObserver) + empty state.
 * Extrait de CreatorPlaylistsSection. Le sentinel pré-fetche 200px avant le
 * bas pour une transition fluide.
 */
export function PlaylistInfiniteList({
  playlists,
  activeGameName,
  onClearFilter,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError = false,
  onLoadMore,
}: PlaylistInfiniteListProps) {
  if (playlists.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-bg-divider bg-bg-elevated px-6 py-10 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-bg-chip/80 text-text-dim">
          <SearchX size={22} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-base text-text">Aucune playlist ne correspond</p>
          <p className="text-sm text-text-muted">
            {activeGameName
              ? "Essaie un autre jeu ou retire le filtre actif."
              : "Aucun résultat pour cette combinaison de filtres."}
          </p>
        </div>
        {activeGameName ? (
          <button type="button" onClick={onClearFilter} className="action-secondary mt-1">
            <X size={14} strokeWidth={2} aria-hidden="true" />
            Retirer le filtre
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {playlists.map((playlist) => (
          <PlaylistAccordion key={playlist.id} playlist={playlist} variant="game" />
        ))}
      </div>

      {hasNextPage && (
        <LoadMore
          items="playlists"
          loading={isFetchingNextPage}
          failed={isFetchNextPageError}
          onLoadMore={onLoadMore}
        />
      )}
    </>
  );
}
