import { useState } from "react";

interface CreatorAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}

/** Même empreinte pour une photo absente, indisponible ou en cours de chargement. */
export function CreatorAvatar({ name, avatarUrl, size: requestedSize = 40 }: CreatorAvatarProps) {
  const size = Math.max(16, requestedSize);
  const [unavailable, setUnavailable] = useState<string>();
  if (avatarUrl && avatarUrl !== unavailable) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        loading="lazy"
        style={{ width: size, height: size }}
        onError={() => setUnavailable(avatarUrl)}
        className="shrink-0 rounded-full bg-bg-chip object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-bg-chip-active font-semibold text-text"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {Array.from(name.trim())[0]?.toUpperCase()}
    </span>
  );
}
