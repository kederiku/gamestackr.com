import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import { HeroStat } from "@/components/taxonomy/HeroStat";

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
    { label: "Playlists", value: playlistsCount > 0 ? String(playlistsCount) : null },
    { label: "Vidéos", value: videosCount > 0 ? String(videosCount) : null },
    {
      label: "Durée",
      value: totalDurationSeconds > 0 ? formatDurationLong(totalDurationSeconds) : null,
    },
    { label: "Jeux", value: uniqueGamesCount > 0 ? String(uniqueGamesCount) : null },
  ].filter((s): s is { label: string; value: string } => s.value !== null);

  if (stats.length === 0) return null;

  return (
    <dl className="grid grid-cols-2 gap-5 border-y border-bg-divider py-5 sm:flex sm:gap-12">
      {stats.map((s) => (
        <HeroStat key={s.label} value={s.value} label={s.label} />
      ))}
    </dl>
  );
}
