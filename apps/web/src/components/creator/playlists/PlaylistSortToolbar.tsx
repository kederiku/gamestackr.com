import { ArrowDownAZ, Hourglass, Sparkles } from "lucide-react";
import { SegmentedControl } from "@/components/SegmentedControl";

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
    <SegmentedControl
      label="Trier les playlists"
      value={sort}
      onChange={onSortChange}
      options={[
        { value: "recent", label: "Récents", icon: Sparkles },
        { value: "alpha", label: "A → Z", icon: ArrowDownAZ },
        { value: "duration", label: "Durée", icon: Hourglass },
      ]}
    />
  );
}
