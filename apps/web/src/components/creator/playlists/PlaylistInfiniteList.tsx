import type { components } from "@gamestackr/api-types";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadMore } from "@/components/LoadMore";
import { PlaylistAccordion } from "@/components/PlaylistAccordion";

type Playlist = components["schemas"]["Playlist"];

interface PlaylistInfiniteListProps {
  playlists: readonly Playlist[];
  filtered: boolean;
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
  filtered,
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError = false,
  onLoadMore,
}: PlaylistInfiniteListProps) {
  if (playlists.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Aucune playlist ne correspond"
        description={
          filtered
            ? "Essaie un autre jeu ou retire le filtre actif."
            : "Aucun résultat pour cette combinaison de filtres."
        }
      />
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
