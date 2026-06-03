import type { components } from "@gamestackr/api-types";
import { formatDuration } from "@gamestackr/utils";
import { CheckCircle2, ChevronRight, Play } from "lucide-react";
import { memo } from "react";
import { cn } from "@/lib/cn";

type Video = components["schemas"]["Video"];

interface VideoRowProps {
  video: Video;
  highlighted?: boolean;
  onClick?: () => void;
  /** Vidéo entièrement vue (`progress_seconds >= duration * 0.95`). Affiche
   *  un check vert + opacity réduite sur toute la ligne (pattern YouTube
   *  /Netflix). Source automatique via `useWatchedVideos(playlistId)`. */
  isWatched?: boolean;
  /** Ratio de progression (0..1) — affiche une barre proportionnelle sur
   *  la thumbnail (style YouTube). 0 = pas démarré (pas de barre), 1 = vu
   *  intégralement (combiné avec `isWatched`). */
  progressRatio?: number;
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
function VideoRowImpl({
  video,
  highlighted = false,
  onClick,
  isWatched = false,
  progressRatio = 0,
}: VideoRowProps) {
  const clampedRatio = Math.min(Math.max(progressRatio, 0), 1);
  const showProgressBar = clampedRatio > 0 && !isWatched;
  const thumbUrl =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        isWatched
          ? `Vu : ${video.title}`
          : highlighted
            ? `Lecture en cours : ${video.title}`
            : video.title
      }
      className={cn(
        "group/video flex w-full cursor-pointer items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-white/[0.03]",
        // État highlight : liseré accent gradient à gauche (3px, plus marqué
        // que les 2px précédents) + bg-accent-muted subtle. Cohérent avec
        // le pattern actif de PlaylistAccordion.
        highlighted && "bg-accent-muted/15",
        // Vidéo déjà vue : opacity dim sur toute la ligne (texte + thumb).
        // Pattern Netflix : signale « consommé » sans cacher l'item (l'user
        // doit pouvoir revisionner). On garde l'opacity full au hover.
        isWatched && !highlighted && "opacity-60 hover:opacity-100",
      )}
    >
      {/* Thumbnail : ring subtle au repos, ring accent quand highlighted —
       *  matche le pattern visuel "actif" des autres composants. */}
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-md transition-shadow",
          highlighted
            ? "ring-2 ring-accent-to/50"
            : "ring-1 ring-white/[0.06] group-hover/video:ring-white/15",
        )}
        style={{ width: 120 }}
      >
        <img src={thumbUrl} alt="" loading="lazy" className="aspect-video w-full object-cover" />
        {/* Duration badge bottom-right sur la thumbnail — pattern YouTube
         *  / Netflix. Plus discoverable que la durée en text-dim sous le
         *  titre, et libère une ligne pour les métas. */}
        <span className="absolute right-1 bottom-1 rounded-[4px] bg-black/75 px-1 py-px font-medium font-mono text-[10px] text-white tabular-nums backdrop-blur-md">
          {formatDuration(video.duration_seconds)}
        </span>
        {/* Indicateur "en cours" : barre de progression proportionnelle en
         *  bas de la thumbnail (pattern YouTube). Track gris semi-transparent
         *  pleine largeur + fill gradient accent jusqu'à `progressRatio`. */}
        {showProgressBar ? (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/15"
          >
            <div
              className="h-full bg-gradient-to-r from-accent-from to-accent-to"
              style={{ width: `${Math.round(clampedRatio * 100)}%` }}
            />
          </div>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate font-display font-semibold text-[13px] -tracking-[0.005em] transition-colors",
            highlighted ? "text-accent-to" : "text-text",
          )}
        >
          {video.title}
        </p>
        {video.subtitle ? (
          <p className="mt-1 truncate font-mono text-[11px] text-text-dim tracking-[0.02em]">
            {video.subtitle}
          </p>
        ) : null}
      </div>
      {/* Icône statut côté droit, ordre de priorité :
       *  1. highlighted (vidéo courante) → Play filled accent
       *  2. isWatched (vue) → CheckCircle vert
       *  3. fallback → chevron neutre */}
      {highlighted ? (
        <Play size={14} className="shrink-0 text-accent-to" fill="currentColor" strokeWidth={0} />
      ) : isWatched ? (
        <CheckCircle2
          size={16}
          aria-hidden="true"
          className="shrink-0 text-emerald-400"
          strokeWidth={2}
        />
      ) : (
        <ChevronRight
          size={14}
          aria-hidden="true"
          className="shrink-0 text-text-faint transition-colors group-hover/video:text-text-muted"
          strokeWidth={2}
        />
      )}
    </button>
  );
}

export const VideoRow = memo(VideoRowImpl);
