import type { components } from "@gamestackr/api-types";
import { formatDuration } from "@gamestackr/utils";
import { Image } from "expo-image";
import { CheckCircle2, ChevronRight, Play } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { THUMB_HEIGHT, THUMB_WIDTH } from "@/lib/dimensions";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

type Video = components["schemas"]["Video"];

interface VideoRowProps {
  video: Video;
  highlighted?: boolean;
  onPress?: () => void;
  /** Vidéo entièrement vue (`progress_seconds >= duration * 0.95`). Affiche
   *  une coche verte + opacité réduite sur la ligne (pattern YouTube/Netflix).
   *  Source : `useWatchedVideos(playlistId).completed` — parité web VideoRow. */
  isWatched?: boolean;
  /** Ratio de progression (0..1) — barre proportionnelle en bas de la
   *  thumbnail (style YouTube). 0 = pas démarré (pas de barre). */
  progressRatio?: number;
}

/**
 * Ligne vidéo dans une liste — thumbnail + titre + sous-titre + durée en badge.
 *
 * Parité avec `apps/web/src/components/VideoRow.tsx` : badge durée incrusté
 * bottom-right sur la thumbnail (au lieu d'une ligne de texte), coche « vu »
 * et barre de progression « en cours » pilotées par le caller (VideoStackedList).
 */
export function VideoRow({
  video,
  highlighted = false,
  onPress,
  isWatched = false,
  progressRatio = 0,
}: VideoRowProps) {
  const colors = useColors();
  const clampedRatio = Math.min(Math.max(progressRatio, 0), 1);
  const showProgressBar = clampedRatio > 0 && !isWatched;
  const thumbUri =
    video.thumbnail_url || `https://i.ytimg.com/vi/${video.youtube_id}/hqdefault.jpg`;

  return (
    <Pressable
      accessibilityRole="button"
      // Préfixe d'état pour les lecteurs d'écran — même hiérarchie que le web :
      // « Vu » prime sur l'action générique (la ligne reste re-jouable).
      accessibilityLabel={isWatched ? `Vu : ${video.title}` : `Lire la vidéo : ${video.title}`}
      accessibilityState={{ selected: highlighted }}
      onPress={onPress}
      className={`flex-row items-center gap-3 px-3 py-2.5 active:opacity-70 ${
        highlighted
          ? "border-l-2 border-accent-to bg-accent-muted/15"
          : isWatched
            ? "opacity-60"
            : ""
      }`}
    >
      <View
        style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT, borderRadius: RADIUS.button }}
        className="overflow-hidden"
      >
        <Image
          source={thumbUri}
          style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT }}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
        />
        {/* Badge durée incrusté bottom-right — pattern YouTube/Netflix, parité
            avec le badge web. Plus découvrable que la durée en texte dim. */}
        <View className="absolute right-1 bottom-1 rounded bg-black/75 px-1 py-px">
          <Text className="font-medium text-[10px] text-white">
            {formatDuration(video.duration_seconds)}
          </Text>
        </View>
        {/* Indicateur « en cours » : barre proportionnelle en bas de la
            thumbnail (track semi-transparent + fill accent). */}
        {showProgressBar ? (
          <View className="absolute right-0 bottom-0 left-0 h-1 overflow-hidden bg-white/20">
            <View
              testID={`video-progress-${video.youtube_id}`}
              className="h-full bg-accent-to"
              style={{ width: `${Math.round(clampedRatio * 100)}%` }}
            />
          </View>
        ) : null}
      </View>
      <View className="flex-1">
        <Text className="font-semibold text-sm text-text" numberOfLines={1}>
          {video.title}
        </Text>
        {video.subtitle ? (
          <Text className="mt-0.5 text-text-muted text-xs" numberOfLines={1}>
            {video.subtitle}
          </Text>
        ) : null}
      </View>
      {/* Icône statut, ordre de priorité : courante → Play ; vue → coche ;
          fallback → chevron (même priorité que le web). */}
      {highlighted ? (
        <Play size={16} color={colors.accentTo} fill={colors.accentTo} strokeWidth={0} />
      ) : isWatched ? (
        // testID porté par un View wrapper : lucide-react-native mappe
        // `testID` vers `data-testid` (web) — invisible pour RNTL.
        <View testID={`video-watched-${video.youtube_id}`}>
          <CheckCircle2 size={16} color={colors.success} strokeWidth={2} />
        </View>
      ) : (
        <ChevronRight size={16} color={colors.textMuted} strokeWidth={2} />
      )}
    </Pressable>
  );
}
