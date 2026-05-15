import { Film } from "lucide-react";
import { usePlaylistsByGame } from "@/api/queries";
import { EmptyState } from "../EmptyState";
import { PlaylistsSection } from "../PlaylistsSection";

interface SectionPlaylistsProps {
  gameId: number;
}

/** Section "Let's Play" : playlists YouTube de creators sur ce jeu. Si
 * aucune, empty state. Le nom data ("playlist") reste technique côté code ;
 * côté UI on dit "Let's Play" car c'est le type de contenu produit. */
export function SectionPlaylists({ gameId }: SectionPlaylistsProps) {
  const { data, isLoading } = usePlaylistsByGame(gameId);
  const isEmpty = !isLoading && (data?.results?.length ?? 0) === 0;

  if (isEmpty) {
    return (
      <EmptyState
        icon={Film}
        title="Pas encore de Let's Play"
        description="Aucun creator n'a partagé de Let's Play sur ce jeu pour l'instant."
      />
    );
  }
  return <PlaylistsSection gameId={gameId} />;
}
