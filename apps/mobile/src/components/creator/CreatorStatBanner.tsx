import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import { Text, View } from "react-native";

type Creator = components["schemas"]["Creator"];

interface CreatorStatBannerProps {
  creator: Creator;
}

/**
 * Stats inline sous le hero créateur — `[5 PLAYLISTS] [25 VIDÉOS] [30H] [12 JEUX]`.
 *
 * Portage RN de `apps/web/src/components/creator/CreatorStatBanner.tsx` :
 * signal de richesse immédiat à l'arrivée sur la fiche (un créateur à 5
 * playlists vs 200 vidéos, ça ne se devine pas en scrollant).
 *
 * Graceful : si TOUTES les stats sont à 0/null (créateur pas encore seedé),
 * le banner ne se rend pas. Chaque stat individuelle à 0 est aussi masquée
 * (même règle que le web). Les counts viennent du CreatorSerializer annoté
 * (action retrieve uniquement — `null` sur les shapes nested).
 */
export function CreatorStatBanner({ creator }: CreatorStatBannerProps) {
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
    <View
      testID="creator-stat-banner"
      className="flex-row flex-wrap gap-x-8 gap-y-4 border-bg-divider border-t px-4 pt-5 pb-1"
    >
      {stats.map((s) => (
        // Le label visuel est en uppercase tracking — le SR lit le couple
        // « label : valeur » d'un bloc (parité avec le <dl> web).
        <View key={s.label} accessible accessibilityLabel={`${s.label} : ${s.value}`}>
          <Text className="font-bold text-text text-xl tabular-nums">{s.value}</Text>
          <Text className="mt-0.5 font-medium text-[11px] text-text-dim uppercase tracking-widest">
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
