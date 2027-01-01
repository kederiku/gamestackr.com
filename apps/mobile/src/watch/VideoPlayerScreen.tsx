import type { components } from "@gamestackr/api-types";
import * as ScreenOrientation from "expo-screen-orientation";
import { ChevronLeft, PackageX } from "lucide-react-native";
import { useEffect } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { EmptyState } from "@/components/EmptyState";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { PLAYER_RATIO } from "@/lib/dimensions";
import { useColors } from "@/lib/useThemeSync";
import { EpisodeDetails } from "./EpisodeDetails";
import { useEpisodePlayback } from "./useEpisodePlayback";

const SIDE_PADDING = 16;

interface VideoPlayerScreenProps {
  playlistId: number | undefined;
  youtubeId: string;
  onBack: () => void;
  onSelect: (video: components["schemas"]["Video"]) => void;
  onOpenGame: (slug: string) => void;
  onOpenCreator: (slug: string) => void;
}

export function VideoPlayerScreen({
  playlistId,
  youtubeId,
  onBack,
  onSelect,
  onOpenGame,
  onOpenCreator,
}: VideoPlayerScreenProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { data: playlist, isLoading, isError } = api.usePlaylist(playlistId);
  const {
    currentVideo,
    videoIndex,
    watchedIds,
    progressByYoutubeId,
    autoplayNext,
    toggleAutoplay,
    playerProps,
  } = useEpisodePlayback(playlist, playlistId, youtubeId, onSelect);

  // Au mount : autoriser toutes les orientations (l'app est verrouillée en
  // portrait par app.json, on lève la contrainte sur cette page seulement).
  // Au unmount : restaurer le verrou portrait pour le reste de l'app.
  // .catch sur les deux : sur tablette Android avec rotation système
  // verrouillée, lockAsync peut rejeter — on laisse silencieusement le device
  // décider, le layout responsive ci-dessous gère les deux cas.
  useEffect(() => {
    void ScreenOrientation.unlockAsync().catch(() => undefined);
    return () => {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(
        () => undefined,
      );
    };
  }, []);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color={colors.accentTo} />
      </View>
    );
  }

  if (isError || !playlist || !currentVideo) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <EmptyState
          icon={PackageX}
          title={
            isError || !playlist ? "Playlist introuvable" : "Vidéo introuvable dans cette playlist"
          }
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retour"
              onPress={onBack}
              className="mt-2 rounded-full bg-bg-chip px-4 py-2 active:opacity-70"
            >
              <Text className="font-semibold text-sm text-text">Retour</Text>
            </Pressable>
          }
        />
      </View>
    );
  }

  const isLandscape = windowWidth > windowHeight;
  const backButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Retour"
      onPress={onBack}
      style={{ top: insets.top + 16, left: insets.left + 16 }}
      className="absolute z-20 size-10 items-center justify-center rounded-full bg-black/60 active:opacity-70"
    >
      <ChevronLeft size={22} color="white" strokeWidth={2.5} />
    </Pressable>
  );

  const meta = (
    <EpisodeDetails
      playlist={playlist}
      currentVideo={currentVideo}
      videoIndex={videoIndex}
      autoplayNext={autoplayNext}
      toggleAutoplay={toggleAutoplay}
      onOpenGame={onOpenGame}
      onOpenCreator={onOpenCreator}
    />
  );

  const stackedList = (
    <VideoStackedList
      videos={playlist.videos}
      currentVideoId={currentVideo.youtube_id}
      onSelect={onSelect}
      watchedIds={watchedIds}
      progressByYoutubeId={progressByYoutubeId}
    />
  );

  if (isLandscape) {
    // Layout paysage : 60% player gauche, 40% meta + liste à droite (pattern
    // YouTube landscape sur tablette). Le bloc meta scrolle avec la liste
    // (description complète).
    const leftWidth = windowWidth * PLAYER_RATIO - SIDE_PADDING * 2;
    const playerWidth = Math.min(leftWidth, (windowHeight - SIDE_PADDING * 2) * (16 / 9));
    const playerHeight = playerWidth * (9 / 16);

    return (
      <View className="flex-1 flex-row bg-bg">
        {backButton}
        <View
          style={{ width: windowWidth * PLAYER_RATIO }}
          className="items-center justify-center bg-black"
        >
          <VideoEmbed
            youtubeId={currentVideo.youtube_id}
            width={playerWidth}
            height={playerHeight}
            {...playerProps}
          />
        </View>
        <View className="flex-1 border-bg-divider border-l">
          <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
            {meta}
            <View className="px-3">{stackedList}</View>
          </ScrollView>
        </View>
      </View>
    );
  }

  // Layout portrait : player full-width 16:9 en haut (sous la status bar +
  // bouton retour), meta + liste scrollables en dessous. Pattern YouTube mobile.
  const playerWidth = windowWidth;
  const playerHeight = playerWidth * (9 / 16);

  return (
    <View className="flex-1 bg-bg">
      {backButton}
      <View style={{ marginTop: insets.top, width: playerWidth }} className="bg-black">
        <VideoEmbed
          youtubeId={currentVideo.youtube_id}
          width={playerWidth}
          height={playerHeight}
          {...playerProps}
        />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
        {meta}
        <View className="px-3 pb-3">{stackedList}</View>
      </ScrollView>
    </View>
  );
}
