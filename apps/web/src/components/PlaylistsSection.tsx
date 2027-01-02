import type { components } from "@gamestackr/api-types";
import { ArrowDownAZ, Clock } from "lucide-react";
import { useMemo, useState } from "react";
import { PlaylistAccordion } from "./PlaylistAccordion";
import { SegmentedControl } from "./SegmentedControl";

type Playlist = components["schemas"]["Playlist"];
type SortKey = "recent" | "alpha";

/** Tri local des Let's Play chargés par SectionPlaylists. */
export function PlaylistsSection({ playlists }: { playlists: readonly Playlist[] }) {
  const [sort, setSort] = useState<SortKey>("recent");
  const sorted = useMemo(() => {
    return [...playlists].sort(
      sort === "alpha"
        ? (a, b) => a.name.localeCompare(b.name, "fr")
        : (a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""),
    );
  }, [playlists, sort]);

  return (
    <div>
      {sorted.length > 1 && (
        <div className="mb-4 flex justify-end">
          <SegmentedControl
            label="Trier les Let's Play"
            value={sort}
            onChange={setSort}
            options={[
              { value: "recent", label: "Récents", icon: Clock },
              { value: "alpha", label: "A → Z", icon: ArrowDownAZ },
            ]}
          />
        </div>
      )}
      <div className="space-y-3">
        {sorted.map((playlist) => (
          <PlaylistAccordion key={playlist.id} playlist={playlist} />
        ))}
      </div>
    </div>
  );
}
