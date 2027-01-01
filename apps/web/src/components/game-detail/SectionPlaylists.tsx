import { Film } from "lucide-react";
import { api } from "@/api/queries";
import { RetryNotice } from "@/components/LoadMore";
import { EmptyState } from "../EmptyState";
import { PlaylistsSection } from "../PlaylistsSection";

interface SectionPlaylistsProps {
  gameId: number;
}

export function SectionPlaylists({ gameId }: SectionPlaylistsProps) {
  const { data, isLoading, isError, refetch } = api.usePlaylistsByGame(gameId);
  if (isError && !data)
    return <RetryNotice message="Impossible de charger les Let's Play." onRetry={refetch} />;
  const isEmpty = !isLoading && (data?.results?.length ?? 0) === 0;

  if (isEmpty) {
    return (
      <EmptyState
        icon={Film}
        title="Pas encore de Let's Play"
        description="Aucun créateur n'a partagé de Let's Play sur ce jeu pour l'instant."
      />
    );
  }
  return <PlaylistsSection gameId={gameId} />;
}
