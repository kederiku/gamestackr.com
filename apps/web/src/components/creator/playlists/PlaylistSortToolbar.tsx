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
    <div className="flex max-w-full items-center gap-1 self-start rounded-card bg-bg-elevated p-1">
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
        "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-button px-2 font-medium text-sm transition-colors sm:px-3",
        active ? "bg-bg-chip-active text-accent" : "text-text-muted hover:text-text",
      )}
    >
      <Icon className="hidden min-[380px]:block" size={15} strokeWidth={2} aria-hidden="true" />
      {children}
    </button>
  );
}
