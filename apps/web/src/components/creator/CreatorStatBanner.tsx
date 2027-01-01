import type { components } from "@gamestackr/api-types";
import { formatDurationLong, pluralize } from "@gamestackr/utils";
import { StatBanner } from "@/components/taxonomy/HeroStat";

type Creator = components["schemas"]["Creator"];

interface CreatorStatBannerProps {
  creator: Creator;
}

export function CreatorStatBanner({ creator }: CreatorStatBannerProps) {
  // Tous les counts viennent du CreatorSerializer backend. `null` (champ
  // pas annoté pour ce contexte) = on traite comme 0 et on n'affiche pas.
  const playlistsCount = creator.playlists_count ?? 0;
  const videosCount = creator.videos_count ?? 0;
  const totalDurationSeconds = creator.total_duration_seconds ?? 0;
  const uniqueGamesCount = creator.unique_games_count ?? 0;

  const stats = [
    {
      label: pluralize(playlistsCount, "Playlist"),
      value: playlistsCount > 0 ? String(playlistsCount) : null,
    },
    { label: pluralize(videosCount, "Vidéo"), value: videosCount > 0 ? String(videosCount) : null },
    {
      label: "Durée",
      value: totalDurationSeconds > 0 ? formatDurationLong(totalDurationSeconds) : null,
    },
    {
      label: pluralize(uniqueGamesCount, "Jeu", "Jeux"),
      value: uniqueGamesCount > 0 ? String(uniqueGamesCount) : null,
    },
  ].filter((s): s is { label: string; value: string } => s.value !== null);

  return <StatBanner stats={stats} />;
}
