import { Play } from "lucide-react";
import { Link } from "react-router";
import type { FavoriteVideo } from "@/favorites/useFavorites";
import { cn } from "@/lib/cn";

/**
 * Carte d'un favori VIDÉO (épisode de Let's Play) — miniature YouTube 16:9 +
 * NOM DE LA VIDÉO (titre YouTube) + jeu en sous-titre.
 *
 * WHY : sur la page favoris, une vidéo doit se lire comme une vidéo (format
 *   paysage + bouton lecture), pas comme une fiche jeu (GameCard portrait).
 *   La miniature stockée (`thumbnail_url`) est privilégiée ; fallback sur la
 *   miniature dérivée de l'ID YouTube si absente (anciens favoris).
 */
export function FavoriteVideoCard({ video }: { video: FavoriteVideo }) {
  const thumbnail =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <Link
      to={`/playlists/${video.playlist_id}/videos/${video.youtube_id}`}
      aria-label={`Regarder ${video.name}`}
      className="group/vid block transition-transform duration-200 ease-[var(--ease-out)] hover:-translate-y-1 active:translate-y-0"
    >
      <div className="relative aspect-video overflow-hidden rounded-card bg-bg-card ring-1 ring-white/[0.06] transition-[box-shadow] duration-200 ease-[var(--ease-out)] group-hover/vid:ring-white/[0.14]">
        <img
          src={thumbnail}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 ease-[var(--ease-out)] group-hover/vid:scale-[1.05]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.55),transparent_45%)]"
        />
        {/* Bouton lecture centré — code visuel « vidéo ». */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span
            className={cn(
              "flex size-12 items-center justify-center rounded-full",
              "bg-black/55 text-white shadow-lg ring-1 ring-white/25 backdrop-blur-sm",
              "transition-[transform,background-color] duration-200 ease-[var(--ease-out)]",
              "group-hover/vid:scale-110 group-hover/vid:bg-accent-to/85",
            )}
          >
            <Play size={20} strokeWidth={0} fill="currentColor" className="ml-0.5" />
          </span>
        </span>
      </div>

      <p className="mt-2.5 line-clamp-2 font-medium text-[13px] text-text leading-[1.35] -tracking-[0.005em]">
        {video.name}
      </p>
      {video.game_name ? (
        <p className="mt-0.5 truncate font-mono text-[11px] text-text-dim">{video.game_name}</p>
      ) : null}
    </Link>
  );
}
