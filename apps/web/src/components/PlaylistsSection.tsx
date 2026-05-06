import type { components } from "@gamestackr/api-types";
import { ArrowDownAZ, Clock } from "lucide-react";
import { useMemo, useState } from "react";
import { usePlaylistsByGame } from "@/api/queries";
import { PlaylistAccordion } from "./PlaylistAccordion";

type Playlist = components["schemas"]["Playlist"];
type SortKey = "recent" | "alpha";

interface PlaylistsSectionProps {
  gameId: number;
}

export function PlaylistsSection({ gameId }: PlaylistsSectionProps) {
  const [sort, setSort] = useState<SortKey>("recent");
  const { data, isLoading } = usePlaylistsByGame(gameId);

  const playlists: Playlist[] = useMemo(() => {
    if (!data?.results) return [];
    const sorted = [...data.results];
    if (sort === "alpha") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, "fr"));
    } else {
      sorted.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    }
    return sorted;
  }, [data, sort]);

  if (isLoading) {
    return (
      <div className="mt-7 flex justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-accent-to border-t-transparent" />
      </div>
    );
  }

  if (playlists.length === 0) return null;

  return (
    <section>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold text-text-muted text-xs uppercase tracking-wider">
          Let's play
        </h2>
        <button
          type="button"
          onClick={() => setSort((s) => (s === "recent" ? "alpha" : "recent"))}
          className="flex items-center gap-1.5 rounded-full bg-bg-chip px-3 py-1.5 font-medium text-sm text-text transition-colors hover:bg-bg-chip-active"
        >
          {sort === "recent" ? (
            <Clock size={14} strokeWidth={2} />
          ) : (
            <ArrowDownAZ size={14} strokeWidth={2} />
          )}
          {sort === "recent" ? "Récents" : "A → Z"}
        </button>
      </header>
      <div className="space-y-3">
        {playlists.map((playlist) => (
          <PlaylistAccordion key={playlist.id} playlist={playlist} />
        ))}
      </div>
    </section>
  );
}
