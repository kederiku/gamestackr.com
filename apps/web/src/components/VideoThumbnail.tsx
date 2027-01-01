import { useState } from "react";

/** Miniature décorative, à côté du titre de l’épisode qui nomme déjà le lien. */
export function VideoThumbnail({ src }: { src?: string | null }) {
  const [unavailable, setUnavailable] = useState<string>();
  if (!src || src === unavailable) {
    return <span aria-hidden="true" className="art-vista block size-full" />;
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setUnavailable(src)}
      className="size-full object-cover"
    />
  );
}
