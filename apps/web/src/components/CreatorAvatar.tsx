interface CreatorAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}

/**
 * Avatar créateur YouTube — photo si `avatarUrl` présent, sinon initiale gradient.
 *
 * WHY : distinct du composant `Avatar` (utilisateur app) car les créateurs
 *   ONT une vraie photo (avatar YouTube scrapé par le backend). Taille
 *   paramétrable en pixels au lieu de preset sm/md/lg parce qu'utilisé à
 *   plus de tailles que `Avatar` : 32px dans `VideoRow`/`VideoStackedList`,
 *   40px dans `PlaylistAccordion` variant creator, 120px dans `CreatorHero`.
 *   Le preset enum aurait été contraignant.
 * STRUCTURE :
 *   - Si `avatarUrl` présent : `<img loading="lazy">` rond, object-cover
 *     (gère bien les avatars non carrés YouTube)
 *   - Sinon : structure identique à `Avatar` (outer gradient + inner bg-bg-
 *     elevated + initiale) mais sizing inline via `style={{ width, height }}`
 *     pour respecter la prop pixel-exacte
 *   - Initiale calculée comme `name.slice(0, 1).toUpperCase()`
 *   - `fontSize` proportionnel : `size * 0.42` (sweet spot visuel testé)
 * USAGE : `<CreatorAvatar name="Squeezie" avatarUrl={creator.avatar_url} size={40} />`.
 * DEPS : aucune lib externe, composant pur self-contained.
 */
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
