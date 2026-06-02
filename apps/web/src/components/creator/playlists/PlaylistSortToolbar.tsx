import { ArrowDownAZ, Hourglass, type LucideIcon, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

export type SortKey = "recent" | "alpha" | "duration";

interface PlaylistSortToolbarProps {
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
}

/**
 * Toolbar de tri des playlists (Récents / A→Z / Durée) — segmented control.
 * Server-driven : `sort` pilote la query côté route. Extrait de
 * CreatorPlaylistsSection.
 */
export function PlaylistSortToolbar({ sort, onSortChange }: PlaylistSortToolbarProps) {
  return (
    <div className="flex items-center gap-1 self-start rounded-pill bg-bg-chip p-0.5">
      <SortButton current={sort} value="recent" onChange={onSortChange} icon={Sparkles}>
        Récents
      </SortButton>
      <SortButton current={sort} value="alpha" onChange={onSortChange} icon={ArrowDownAZ}>
        A → Z
      </SortButton>
      <SortButton current={sort} value="duration" onChange={onSortChange} icon={Hourglass}>
        Durée
      </SortButton>
    </div>
  );
}

interface SortButtonProps {
  current: SortKey;
  value: SortKey;
  onChange: (v: SortKey) => void;
  icon: LucideIcon;
  children: React.ReactNode;
}

function SortButton({ current, value, onChange, icon: Icon, children }: SortButtonProps) {
  const active = current === value;
  return (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-pill px-2.5 font-medium text-xs transition-colors",
        active ? "bg-bg-elevated text-text shadow-sm" : "text-text-muted hover:text-text",
      )}
    >
      <Icon size={12} strokeWidth={2} aria-hidden="true" />
      {children}
    </button>
  );
}
