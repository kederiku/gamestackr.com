interface CreatorAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}

export function CreatorAvatar({ name, avatarUrl, size = 40 }: CreatorAvatarProps) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        loading="lazy"
        style={{ width: size, height: size }}
        className="rounded-full object-cover"
      />
    );
  }

  const initial = name.slice(0, 1).toUpperCase();
  const innerSize = size - 4;
  const fontSize = size * 0.42;

  return (
    <div
      className="flex items-center justify-center rounded-full bg-gradient-to-br from-accent-from to-accent-to"
      style={{ width: size, height: size }}
    >
      <div
        className="flex items-center justify-center rounded-full bg-bg-elevated"
        style={{ width: innerSize, height: innerSize }}
      >
        <span className="font-bold text-text" style={{ fontSize }}>
          {initial}
        </span>
      </div>
    </div>
  );
}
