import { CreatorAvatar } from "@/components/CreatorAvatar";
import { creatorGradient } from "@/lib/colors";

interface CreatorChipProps {
  name: string;
  /** Slug du creator — pilote le gradient déterministe du fallback. */
  slug?: string | null;
  avatarUrl?: string | null;
}

/**
 * Chip creator compact (16px) — avatar photo ou initiale sur gradient + nom.
 *
 * WHY : dupliqué verbatim entre `ContinueCard` (home) et `HistoryRow`
 *   (/profile/history) — avatar YouTube si dispo, sinon initiale sur le
 *   gradient signature du creator (`creatorGradient`). Rend un fragment :
 *   le parent fournit le wrapper (`inline-flex items-center gap-1.5 …`) et
 *   peut y accoler d'autres méta (pourcentage, séparateurs).
 * DEPS : `CreatorAvatar`, `creatorGradient` (lib/colors).
 */
export function CreatorChip({ name, slug, avatarUrl }: CreatorChipProps) {
  return (
    <>
      {avatarUrl ? (
        <CreatorAvatar name={name} avatarUrl={avatarUrl} size={16} />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-4 items-center justify-center rounded-full font-semibold text-[9px] text-white"
          style={{ background: creatorGradient(slug) }}
        >
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span>{name}</span>
    </>
  );
}
