import { Film } from "lucide-react-native";
import { View } from "react-native";
import { usePlaylistsByGame } from "@/api/queries";
import { EmptyState } from "../EmptyState";
import { PlaylistsSection } from "../PlaylistsSection";
import { Skeleton } from "../Skeleton";

interface TabPlaylistsProps {
  gameId: number;
}

/** Onglet "Playlists" : contenu des creators sur ce jeu.
 *
 * 3 états : loading (skeleton), empty (EmptyState avec icône), content
 * (`PlaylistsSection` avec liste + sort). Le skeleton est ici (pas délégué
 * à PlaylistsSection) pour rendre la branche loading explicite au niveau de
 * l'onglet — l'utilisateur a un feedback visuel dès le swipe, avant même
 * que la query interne ne réponde. */
export function TabPlaylists({ gameId }: TabPlaylistsProps) {
  const { data, isLoading } = usePlaylistsByGame(gameId);

  if (isLoading) {
    return (
      <View className="mt-7 gap-3 px-4">
        <Skeleton style={{ height: 24, width: "40%", borderRadius: 6 }} />
        <Skeleton style={{ height: 64, borderRadius: 12 }} />
        <Skeleton style={{ height: 64, borderRadius: 12 }} />
      </View>
    );
  }

  if ((data?.results?.length ?? 0) === 0) {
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
