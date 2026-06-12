import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import { useRouter } from "expo-router";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { useWatchedVideos } from "@/watch/useWatchedVideos";
import { CreatorAvatar } from "./CreatorAvatar";
import { GameImage } from "./GameImage";
import { VideoStackedList } from "./VideoStackedList";

type Playlist = components["schemas"]["Playlist"];
type Video = components["schemas"]["Video"];

interface PlaylistAccordionProps {
  playlist: Playlist;
  /** "creator" : avatar+nom du créateur (page Detail jeu).
   *  "game" : image library + nom du jeu (page Creator). */
  variant?: "creator" | "game";
}

export function PlaylistAccordion({ playlist, variant = "creator" }: PlaylistAccordionProps) {
  const router = useRouter();
  const colors = useColors();
  const [open, setOpen] = useState(false);

  const totalSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);
  const videoCount = playlist.videos.length;
  // Indicateurs « vu » / « en cours » par vidéo — source automatique : API
  // pour user connecté, AsyncStorage côté visiteur anonyme (parité web).
  const { completed: watchedIds, progressByYoutubeId } = useWatchedVideos(playlist.id);
  const watchedCount = playlist.videos.reduce(
    (n, v) => n + (watchedIds.has(v.youtube_id) ? 1 : 0),
    0,
  );
  // Suffixe « · X/Y vues » seulement si au moins une vidéo vue (pas de bruit
  // visuel sinon) — même règle que le PlaylistAccordion web.
  const watchedSuffix = watchedCount > 0 ? ` · ${watchedCount}/${videoCount} vues` : "";

  const handleSelectVideo = (video: Video) => {
    router.push({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: String(playlist.id), youtubeId: video.youtube_id },
    });
  };

  const isGameVariant = variant === "game";
  const headerTitle = isGameVariant ? playlist.game.name : playlist.creator.name;

  return (
    <View className="overflow-hidden rounded-2xl bg-bg-elevated">
      <View className="flex-row items-center gap-3 px-4 py-3">
        {isGameVariant ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Voir la fiche de ${playlist.game.name}`}
            onPress={() => {
              tapLight();
              if (playlist.game.slug) router.push(`/games/${playlist.game.slug}`);
            }}
            className="active:opacity-70"
          >
            <View style={{ width: 40, height: 40 }}>
              <GameImage
                slug={requireSlug(playlist.game)}
                name={playlist.game.name}
                assets={playlist.game.assets}
                aspectRatio="square"
              />
            </View>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Voir le profil de ${playlist.creator.name}`}
            onPress={() => {
              tapLight();
              if (playlist.creator.slug) router.push(`/creators/${playlist.creator.slug}`);
            }}
            className="active:opacity-70"
          >
            <CreatorAvatar
              name={playlist.creator.name}
              avatarUrl={playlist.creator.avatar_url}
              size={40}
            />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${headerTitle}, ${videoCount} vidéo${videoCount > 1 ? "s" : ""}`}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            tapLight();
            setOpen((v) => !v);
          }}
          className="flex-1 active:opacity-70"
        >
          <Text className="font-bold text-base text-text" numberOfLines={1}>
            {headerTitle}
          </Text>
          <Text className="mt-0.5 text-text-dim text-xs">
            {videoCount} vidéo{videoCount > 1 ? "s" : ""} · {formatDurationLong(totalSeconds)}
            {watchedSuffix}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={open ? "Replier la playlist" : "Déplier la playlist"}
          accessibilityState={{ expanded: open }}
          hitSlop={8}
          onPress={() => {
            tapLight();
            setOpen((v) => !v);
          }}
          className="p-2 active:opacity-70"
        >
          {open ? (
            <ChevronDown size={20} color={colors.textMuted} strokeWidth={2} />
          ) : (
            <ChevronRight size={20} color={colors.textMuted} strokeWidth={2} />
          )}
        </Pressable>
      </View>
      {open ? (
        <View className="border-bg-divider border-t bg-bg p-3">
          <VideoStackedList
            videos={playlist.videos}
            onSelect={handleSelectVideo}
            watchedIds={watchedIds}
            progressByYoutubeId={progressByYoutubeId}
          />
        </View>
      ) : null}
    </View>
  );
}
