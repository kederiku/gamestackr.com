import type { PlaylistRow } from "@gamestackr/api-client";
import { Flame } from "lucide-react-native";
import { FlatList, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { api } from "@/api/queries";
import { CARD_GAP, CARD_WIDTH } from "@/lib/dimensions";
import { ANIMATION_DURATIONS } from "@/lib/theme";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { useColors } from "@/lib/useThemeSync";
import { SkeletonCard } from "../Skeleton";
import { LetsPlayCard } from "./LetsPlayCard";

/** Seuil minimum de playlists pour rendre la row — parité web
 *  (`MIN_TRENDING` dans apps/web/src/components/home/TrendingRow.tsx). */
const MIN_TRENDING = 3;

/**
 * Row « Tendances » de la home — playlists les plus regardées cette semaine
 * (miroir de `apps/web/src/components/home/TrendingRow.tsx`).
 *
 * Une row Tendances vide est NORMALE (pas de watch-history récente) : on
 * collapse complètement sous `MIN_TRENDING` au lieu d'afficher un placeholder.
 * Titre non cliquable (pas de hub `/trending` — même choix que le web).
 */
export function TrendingRow() {
  const { data, isLoading } = api.useTrendingPlaylists("week");
  const colors = useColors();
  const reduceMotion = useReduceMotionEnabled();

  // Filtre les playlists inutilisables AVANT le seuil de collapse (parité
  // web) : sans 1ʳᵉ vidéo ou sans slug de jeu, la card n'a pas de cible.
  const playlists = (data ?? []).filter((p) => p.first_video_youtube_id && p.game.slug);

  if (!isLoading && playlists.length < MIN_TRENDING) return null;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeIn.duration(ANIMATION_DURATIONS.normal)}
      className="mb-7"
    >
      <View className="mb-3 px-4">
        <View className="mb-1 flex-row items-center gap-1">
          <Flame size={12} color={colors.accentTo} strokeWidth={2.5} />
          <Text
            className="font-semibold text-[10px] uppercase tracking-widest"
            style={{ color: colors.accentTo }}
          >
            Tendances
          </Text>
        </View>
        <Text className="font-bold text-lg text-text">
          Les Let's Play les plus regardés cette semaine
        </Text>
      </View>

      {isLoading ? (
        <View className="flex-row gap-3 px-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonCard key={i} width={CARD_WIDTH} />
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={playlists}
          keyExtractor={(p) => String(p.id)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: CARD_GAP }}
          renderItem={({ item }) => <TrendingCard playlist={item} />}
        />
      )}
    </Animated.View>
  );
}

function TrendingCard({ playlist }: { playlist: PlaylistRow }) {
  // Garde-fou TS — déjà filtré dans TrendingRow.
  if (!playlist.first_video_youtube_id || !playlist.game.slug) return null;
  return (
    <LetsPlayCard
      slug={playlist.game.slug}
      name={playlist.game.name}
      assets={playlist.game.assets}
      year={playlist.game.first_release_year}
      category={playlist.game.category ?? null}
      playlistId={playlist.id}
      firstVideoYoutubeId={playlist.first_video_youtube_id}
      width={CARD_WIDTH}
    />
  );
}
