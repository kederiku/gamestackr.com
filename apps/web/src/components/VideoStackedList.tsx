import type { components } from "@gamestackr/api-types";
import { VideoRow } from "./VideoRow";

type Video = components["schemas"]["Video"];

interface VideoStackedListProps {
  videos: Video[];
  currentVideoId?: string;
  onSelect: (video: Video) => void;
  /** Sets de `youtube_id` à marquer comme vus. Fourni par le caller via
   *  `useWatchedVideos(playlistId).completed` — laissé undefined pour les
   *  contextes où on n'expose pas l'état (ex: prévisualisation publique). */
  watchedIds?: Set<string>;
  /** Position de lecture (s) par `youtube_id`. Permet d'afficher une barre
   *  de progression proportionnelle sur les vidéos en cours. Fourni par
   *  `useWatchedVideos(playlistId).progressByYoutubeId`. */
  progressByYoutubeId?: Map<string, number>;
}

/**
 * Liste empilée de vidéos — wrapper `<ul>` sémantique autour de `VideoRow`.
 *
 * WHY : composant trivial en apparence mais important pour la sémantique
 *   HTML correcte (`<ul><li>` accessible vs `<div>` empilés). Aussi
 *   centralise le style "divide-y" entre items pour rester cohérent entre
 *   les deux contextes d'usage :
 *   1. `PlaylistAccordion` content déplié (fiche jeu / fiche créateur)
 *   2. Sidebar du player route (`/playlists/:id/videos/:youtubeId`)
 *   Highlight de la vidéo courante via `currentVideoId` (passé à chaque
 *   VideoRow pour qu'il sache s'il est l'actif).
 * STRUCTURE : `<ul class="divide-y bg-bg-elevated rounded-2xl">` → `<li>`
 *   par vidéo, chacun contenant un `<VideoRow>` qui prend tout le clickable.
 * DEPS : sous-composant `VideoRow` (composant frère).
 */
export function VideoStackedList({
  videos,
  currentVideoId,
  onSelect,
  watchedIds,
  progressByYoutubeId,
}: VideoStackedListProps) {
  return (
    // Cohérence DS : bg-card + border subtle white/[0.05] + dividers
    // white/[0.04] (vs bg-divider plus contrasté avant). Aligné sur
    // les autres "panels" (PlaylistAccordion, GameMetaSidebar).
    <ul className="divide-y divide-white/[0.04] overflow-hidden rounded-card border border-white/[0.05] bg-bg-card/70">
      {videos.map((video) => {
        const progressSeconds = progressByYoutubeId?.get(video.youtube_id) ?? 0;
        const progressRatio =
          video.duration_seconds > 0 ? progressSeconds / video.duration_seconds : 0;
        return (
          <li key={video.id}>
            <VideoRow
              video={video}
              highlighted={video.youtube_id === currentVideoId}
              onClick={() => onSelect(video)}
              isWatched={watchedIds?.has(video.youtube_id) ?? false}
              progressRatio={progressRatio}
            />
          </li>
        );
      })}
    </ul>
  );
}
