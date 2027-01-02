import { formatEpisodeLabel } from "@gamestackr/api-client";
import { useState } from "react";

interface VideoThumbnailProps {
  src?: string | null;
  episodeNumber?: number;
}

// Une miniature YouTube standard peut vraiment mesurer 120 × 90.
// Pour une demande HQ, ces dimensions signalent l’image grise de secours.
function isYouTubePlaceholder(image: HTMLImageElement) {
  if (image.naturalWidth !== 120 || image.naturalHeight !== 90) return false;
  const { hostname, pathname } = new URL(image.src);
  return (
    (hostname.endsWith(".ytimg.com") || hostname === "img.youtube.com") &&
    /\/hqdefault\.(jpg|webp)$/.test(pathname)
  );
}

/** Miniature décorative, à côté du titre de l’épisode qui nomme déjà le lien. */
export function VideoThumbnail({ src, episodeNumber }: VideoThumbnailProps) {
  const [unavailable, setUnavailable] = useState<string>();
  if (!src || src === unavailable) {
    return (
      <span aria-hidden="true" className="art-vista block size-full">
        {episodeNumber !== undefined && (
          <span className="h-display m-1 inline-block whitespace-nowrap rounded bg-overlay-strong px-1.5 py-0.5 align-top text-lg text-text sm:text-xl">
            {formatEpisodeLabel(episodeNumber)}
          </span>
        )}
      </span>
    );
  }
  return (
    <img
      key={src}
      src={src}
      alt=""
      width={480}
      height={270}
      loading="lazy"
      decoding="async"
      ref={(image) => {
        // Le chargement peut être terminé avant l’hydratation.
        if (image?.complete && (image.naturalWidth === 0 || isYouTubePlaceholder(image))) {
          setUnavailable(src);
        }
      }}
      onLoad={({ currentTarget }) => {
        if (isYouTubePlaceholder(currentTarget)) setUnavailable(src);
      }}
      onError={() => setUnavailable(src)}
      className="size-full object-cover"
    />
  );
}
