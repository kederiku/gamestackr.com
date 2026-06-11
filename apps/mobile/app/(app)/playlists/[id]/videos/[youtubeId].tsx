import type { components } from "@gamestackr/api-types";
import { formatDurationLong } from "@gamestackr/utils";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { ChevronLeft, PackageX } from "lucide-react-native";
import { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { YoutubeIframeRef } from "react-native-youtube-iframe";
import { api } from "@/api/queries";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { EmptyState } from "@/components/EmptyState";
import { FavoriteButton } from "@/components/FavoriteButton";
import { VideoEmbed } from "@/components/VideoEmbed";
import { VideoStackedList } from "@/components/VideoStackedList";
import { ReportButton } from "@/feedback/ReportButton";
import { PLAYER_RATIO } from "@/lib/dimensions";
import { useColors } from "@/lib/useThemeSync";
import { useResumePosition } from "@/watch/useResumePosition";
import { useVideoTracking } from "@/watch/useVideoTracking";

type Video = components["schemas"]["Video"];

const SIDE_PADDING = 16;

export default function VideoPlayerScreen() {
  const { id, youtubeId } = useLocalSearchParams<{ id: string; youtubeId: string }>();
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const playlistId = Number.parseInt(id ?? "", 10) || undefined;
  const { data: playlist, isLoading, isError } = api.usePlaylist(playlistId);

  // Vidéo courante — peut être undefined avant le chargement / si introuvable.
  const currentVideo = playlist?.videos.find((v) => v.youtube_id === youtubeId);

  // Suivi de lecture (progression upsert + reprise au bon timestamp). Hooks
  // appelés INCONDITIONNELLEMENT (avant les early-returns) → ordre stable.
  // L'id Django de la vidéo courante passe par une ref pour rester juste au
  // switch d'épisode (le callback de progression ne se reconstruit pas).
  const playerRef = useRef<YoutubeIframeRef | null>(null);
  const currentVideoIdRef = useRef<number | undefined>(undefined);
  currentVideoIdRef.current = currentVideo?.id;
  const resumeFor = useResumePosition(playlistId);
  const { mutate: upsertSession } = api.useUpsertWatchSession();
  const { onChangeState, onReady } = useVideoTracking({
    playerRef,
    youtubeId: youtubeId ?? "",
    startSeconds: currentVideo ? resumeFor(currentVideo.youtube_id) : 0,
    onProgress: (seconds) => {
      const videoId = currentVideoIdRef.current;
      if (videoId) upsertSession({ video_id: videoId, progress_seconds: seconds });
    },
  });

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

  const handleSwitch = (video: Video) => {
    router.replace({
      pathname: "/playlists/[id]/videos/[youtubeId]",
      params: { id: id ?? "", youtubeId: video.youtube_id },
    });
  };

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color={colors.accentTo} />
      </View>
    );
  }

  if (isError || !playlist) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <EmptyState
          icon={PackageX}
          title="Playlist introuvable"
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retour"
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace("/(app)/(tabs)");
              }}
              className="mt-2 rounded-full bg-bg-chip px-4 py-2 active:opacity-70"
            >
              <Text className="font-semibold text-sm text-text">Retour</Text>
            </Pressable>
          }
        />
      </View>
    );
  }

  if (!currentVideo) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <EmptyState
          icon={PackageX}
          title="Vidéo introuvable dans cette playlist"
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retour"
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace("/(app)/(tabs)");
              }}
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
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/(app)/(tabs)");
      }}
      style={{ top: insets.top + 16, left: insets.left + 16 }}
      className="absolute z-20 size-10 items-center justify-center rounded-full bg-black/60 active:opacity-70"
    >
      <ChevronLeft size={22} color="white" strokeWidth={2.5} />
    </Pressable>
  );

  const meta = (
    <View>
      <View className="flex-row items-center gap-2">
        <CreatorAvatar
          name={playlist.creator.name}
          avatarUrl={playlist.creator.avatar_url}
          size={28}
        />
        <Text className="text-text-muted text-xs">{playlist.creator.name}</Text>
      </View>
      <Text className="mt-1 font-bold text-base text-text" numberOfLines={1}>
        {playlist.game.name}
      </Text>
      <Text className="mt-0.5 text-text-dim text-xs">
        {playlist.videos.length} vidéo{playlist.videos.length > 1 ? "s" : ""} ·{" "}
        {formatDurationLong(playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0))}
      </Text>
      {/* Actions row : Favoris + Signalement côte à côte — visible sans scroll
          immédiatement sous le player, cohérent avec le web (même rangée).
          Signalement discret mais découvrable (objectif produit). */}
      <View className="mt-2 flex-row flex-wrap items-center gap-2">
        <FavoriteButton target={{ type: "video", id: currentVideo.id }} variant="pill" />
        <ReportButton target={{ kind: "video", id: currentVideo.id, label: currentVideo.title }} />
      </View>
    </View>
  );

  if (isLandscape) {
    // Layout paysage : 60% player gauche, 40% liste droite (pattern YouTube
    // landscape sur tablette).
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
            playerRef={playerRef}
            onChangeState={onChangeState}
            onReady={onReady}
          />
        </View>
        <View className="flex-1 border-bg-divider border-l">
          <View className="border-bg-divider border-b px-4 py-3">{meta}</View>
          <ScrollView contentContainerStyle={{ padding: 12 }}>
            <VideoStackedList
              videos={playlist.videos}
              currentVideoId={currentVideo.youtube_id}
              onSelect={handleSwitch}
            />
          </ScrollView>
        </View>
      </View>
    );
  }

  // Layout portrait : player full-width 16:9 en haut (sous la status bar +
  // bouton retour), liste scrollable en dessous. Pattern YouTube mobile.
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
          playerRef={playerRef}
          onChangeState={onChangeState}
          onReady={onReady}
        />
      </View>
      <View className="border-bg-divider border-b px-4 py-3">{meta}</View>
      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 16 }}>
        <VideoStackedList
          videos={playlist.videos}
          currentVideoId={currentVideo.youtube_id}
          onSelect={handleSwitch}
        />
      </ScrollView>
    </View>
  );
}
