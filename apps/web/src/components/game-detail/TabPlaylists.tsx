import { Film } from "lucide-react";
import { usePlaylistsByGame } from "@/api/queries";
import { EmptyState } from "../EmptyState";
import { PlaylistsSection } from "../PlaylistsSection";

interface TabPlaylistsProps {
  gameId: number;
}

/** Onglet "Playlists" : contenu des creators sur ce jeu. Si aucune playlist,
 * empty state pour ne pas laisser un onglet vide. */
export function TabPlaylists({ gameId }: TabPlaylistsProps) {
  const { data, isLoading } = usePlaylistsByGame(gameId);
  const isEmpty = !isLoading && (data?.results?.length ?? 0) === 0;

  if (isEmpty) {
    return (
      <EmptyState
        icon={Film}
        title="Pas encore de playlists"
        description="Aucun creator n'a partagé de playlist sur ce jeu pour l'instant."
      />
    );
  }
  return <PlaylistsSection gameId={gameId} />;
}
