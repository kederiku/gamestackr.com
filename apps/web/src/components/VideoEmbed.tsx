import { cn } from "@/lib/cn";

interface VideoEmbedProps {
  youtubeId: string;
  className?: string;
}

/**
 * Player YouTube embed — iframe 16:9 du parent avec autoplay direct.
 *
 * WHY : seule manière fiable d'embed YouTube cross-platforms (vs `<video>`
 *   qui ne supporte pas YT directement, ou des SDK officiels lourds inutiles
 *   pour notre usage simple). Autoplay activé car l'utilisateur a
 *   explicitement cliqué pour ouvrir la vidéo (lecture du player route
 *   `/playlists/:id/videos/:youtubeId`). `rel=0` empêche YouTube d'afficher
 *   ses vidéos suggérées en fin de lecture (preserve l'UX in-app — la
 *   playlist Gamestackr est censée prendre le relais).
 * STRUCTURE :
 *   - Wrapper `aspect-video` (ratio 16:9 natif Tailwind)
 *   - `overflow-hidden rounded-xl bg-black` (style player)
 *   - iframe avec :
 *     - `allow` = liste complète des permissions YouTube standard
 *     - `allowFullScreen` pour le fullscreen natif
 * USAGE : `<VideoEmbed youtubeId="dQw4w9WgXcQ" />`.
 * DEPS : `cn` uniquement. iframe pure → pas de lib SDK YouTube.
 */
export function VideoEmbed({ youtubeId, className }: VideoEmbedProps) {
  return (
    <div className={cn("aspect-video w-full overflow-hidden rounded-xl bg-black", className)}>
      <iframe
        src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="size-full border-0"
      />
    </div>
  );
}
