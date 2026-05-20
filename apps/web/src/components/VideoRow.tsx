import type { components } from "@gamestackr/api-types";
import { ChevronRight, Play } from "lucide-react";
import { memo } from "react";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/duration";

type Video = components["schemas"]["Video"];

interface VideoRowProps {
  video: Video;
  highlighted?: boolean;
  onClick?: () => void;
}

/**
 * Ligne vidéo dans une liste — thumbnail + titre + sous-titre + durée.
 *
 * WHY : item de liste réutilisable. Utilisé dans deux contextes :
 *   1. `VideoStackedList` dans le player sidebar (`/playlists/:id/videos/:y`)
 *      — affiche la playlist complète avec la vidéo courante highlightée
 *   2. Content déplié de `PlaylistAccordion` (fiche jeu et fiche créateur)
 *      — affiche toutes les vidéos d'une playlist sous l'accordion header
 *   Le contrat est identique : on clique → l'app navigue vers le player de
 *   cette vidéo (ou switch in-place sur la route player).
 * STRUCTURE :
 *   - `<button>` (vraie cible cliquable, pas un div onClick — accessible)
 *   - Thumbnail YouTube 120px aspect-video (fallback `i.ytimg.com/vi/.../hqdefault.jpg`
 *     si `thumbnail_url` absent — l'URL existe toujours côté Google CDN)
 *   - Bloc texte : titre semibold + subtitle muted (optionnel) + durée formatée
 *   - Si `highlighted` : border-l-2 accent-to + bg-accent-muted/15 + icône Play
 *     filled au lieu de chevron (signal visuel "vous êtes là")
 * USAGE : `<VideoRow video={v} highlighted={v.youtube_id === currentId} onClick={...} />`.
 * PERF : wrappée dans `memo()` — utile dans `VideoStackedList` du player
 *   où le user clique sur une vidéo → toute la liste re-render (l'état
 *   `currentVideoId` change). Avec memo, seules les 2 rows concernées
 *   (l'ancienne highlight → false, la nouvelle → true) re-render.
 * DEPS : `formatDuration` (lib/duration), `cn`, icônes Lucide, `memo` React.
 */
function VideoRowImpl({ video, highlighted = false, onClick }: VideoRowProps) {
  const thumbUrl =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-bg-chip/50",
        highlighted && "border-accent-to border-l-2 bg-accent-muted/15",
      )}
    >
      <img
        src={thumbUrl}
        alt=""
        loading="lazy"
        className="aspect-video shrink-0 rounded-md object-cover"
        style={{ width: 120 }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-sm text-text">{video.title}</p>
        {video.subtitle ? (
          <p className="mt-0.5 truncate text-text-muted text-xs">{video.subtitle}</p>
        ) : null}
        <p className="mt-0.5 text-text-dim text-xs">{formatDuration(video.duration_seconds)}</p>
      </div>
      {highlighted ? (
        <Play size={16} className="shrink-0 text-accent-to" fill="currentColor" strokeWidth={0} />
      ) : (
        <ChevronRight size={16} className="shrink-0 text-text-muted" strokeWidth={2} />
      )}
    </button>
  );
}

export const VideoRow = memo(VideoRowImpl);
