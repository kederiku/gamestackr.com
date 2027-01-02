import { Film } from "lucide-react";
import { Link } from "react-router";
import { api } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { RetryNotice } from "@/components/LoadMore";
import { PlaylistsSection } from "@/components/PlaylistsSection";
import { QueryError } from "@/components/QueryError";
import { Skeleton } from "@/components/Skeleton";

export function SectionPlaylists({ gameId }: { gameId: number }) {
  const { data, isError, isPaused, isFetching, refetch } = api.usePlaylistsByGame(gameId);
  if (!data) {
    if (isError || isPaused) {
      return <QueryError title="Impossible de charger les Let's Play" onRetry={refetch} />;
    }
    return (
      <div role="status" aria-label="Chargement des Let's Play" className="space-y-3">
        <Skeleton className="h-24 w-full rounded-card" />
        <Skeleton className="h-24 w-full rounded-card" />
      </div>
    );
  }

  return (
    <>
      {isError && !isFetching && (
        <RetryNotice message="Impossible d’actualiser les Let's Play." onRetry={refetch} />
      )}
      {data.results.length > 0 ? (
        <PlaylistsSection playlists={data.results} />
      ) : (
        <EmptyState
          icon={Film}
          title="Pas encore de Let's Play"
          description="Aucun Let's Play n’est référencé pour ce jeu."
          action={
            <Link to="/browse" className="action-secondary">
              Explorer le catalogue
            </Link>
          }
        />
      )}
    </>
  );
}
