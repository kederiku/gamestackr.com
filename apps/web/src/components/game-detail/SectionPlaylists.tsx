import { Film } from "lucide-react";
import { usePlaylistsByGame } from "@/api/queries";
import { EmptyState } from "../EmptyState";
import { PlaylistsSection } from "../PlaylistsSection";

interface SectionPlaylistsProps {
  gameId: number;
}

/**
 * Section "Let's Play" de la fiche jeu — wrapper conditionnel empty/content.
 *
 * WHY : split en 2 composants distincts :
 *   1. **`SectionPlaylists`** (ici) : décide d'afficher l'EmptyState ou la
 *      vraie section. Sépare le check empty de la logique métier sort/liste.
 *   2. **`PlaylistsSection`** (composant frère racine) : sort + stack
 *      d'accordeons, ne se monte que si on a déjà des playlists.
 *   Sans ce split, on aurait soit un titre h2 suivi de rien (UX mauvaise),
 *   soit la logique sort dans le wrapper avec un branch vide (lecture floue).
 *   Wording UI "Let's Play" — le nom data reste "playlist" côté code car
 *   c'est le terme YouTube technique (une playlist YT contient des vidéos).
 *   Pour l'utilisateur produit, "Let's Play" est plus parlant : ces playlists
 *   YT sont par définition des séries de Let's Play sur le jeu.
 * STRUCTURE :
 *   - `usePlaylistsByGame(gameId)` (TanStack Query)
 *   - Si `data.results.length === 0` (et pas en loading) → `EmptyState`
 *     avec icône Film + message "Aucun creator n'a partagé de Let's Play
 *     sur ce jeu pour l'instant"
 *   - Sinon → `<PlaylistsSection gameId={gameId} />` qui refait son propre
 *     `usePlaylistsByGame` (mais TanStack dedupe automatiquement)
 * NOTE : on appelle `usePlaylistsByGame` 2 fois (ici + PlaylistsSection)
 *   mais TanStack Query déduplique par queryKey → 1 seule requête réseau.
 *   Acceptable même si pas idéal sémantiquement.
 * DEPS : props `gameId`, `usePlaylistsByGame`, sous-composants `EmptyState`
 *   et `PlaylistsSection`.
 */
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
