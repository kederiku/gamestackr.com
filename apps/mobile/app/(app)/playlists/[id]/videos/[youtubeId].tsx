import type { FavoriteEntry } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl, LEGAL_URLS } from "@gamestackr/constants";
import { formatDuration, formatDurationLong } from "@gamestackr/utils";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import * as WebBrowser from "expo-web-browser";
// NOTE : pas d'icône `Youtube` dans lucide-react-native ≥ 1.x (icônes de
// marques retirées) — `ExternalLink` porte la même sémantique « quitte
// l'app », déjà utilisée par la fiche créateur pour « Voir sur YouTube ».
import { ChevronLeft, ExternalLink, ListVideo, PackageX, Share2 } from "lucide-react-native";
import { useCallback, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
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
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { useDisplayPrefsStore } from "@/prefs/store";
import { useContinueWatching } from "@/watch/useContinueWatching";
import { useResumePosition } from "@/watch/useResumePosition";
import { useVideoTracking } from "@/watch/useVideoTracking";
import { useWatchedVideos } from "@/watch/useWatchedVideos";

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

  // Suivi de lecture (progression + reprise au bon timestamp). Hooks appelés
  // INCONDITIONNELLEMENT (avant les early-returns) → ordre stable. Les
  // écritures passent par le hook unifié `useContinueWatching` qui bascule
  // AsyncStorage (anonyme) ↔ API (connecté) — un visiteur jamais connecté ne
  // génère AUCUN appel réseau watch-sessions (même câblage que la route web
  // `playlists.$id.videos.$youtubeId`).
  const playerRef = useRef<YoutubeIframeRef | null>(null);
  const resumeFor = useResumePosition(playlistId);
  const { add, updateProgress } = useContinueWatching();
  // Indicateurs « vu » / « en cours » pour la liste d'épisodes — même UX que
  // les fiches jeu/créateur (PlaylistAccordion). Fonctionne connecté ET
  // anonyme (fallback AsyncStorage du lot B).
  const { completed: watchedIds, progressByYoutubeId } = useWatchedVideos(playlistId);
  // Préférence « lecture auto » persistée (parité web `useAutoplayNext`).
  const autoplayNext = useDisplayPrefsStore((s) => s.autoplayNext);
  const setAutoplayNext = useDisplayPrefsStore((s) => s.setAutoplayNext);
  // On N'OUVRE PAS de session au mount — la première propagation de
  // `onProgress` arrive après 15 s de lecture (seuil `useVideoTracking`).
  // C'est à ce moment-là qu'on crée la session via `add({...snapshot})` :
  // évite de polluer l'historique avec des visites éclair.
  const hasTrackedRef = useRef(false);
  // Reset du flag au switch de vidéo — chaque nouvelle vidéo doit pouvoir
  // déclencher son propre `add` initial.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `youtubeId` est le trigger volontaire.
  useEffect(() => {
    hasTrackedRef.current = false;
  }, [youtubeId]);

  const handleProgress = useCallback(
    (currentSeconds: number, videoId: string) => {
      if (!playlist || !currentVideo) return;
      // Le flush du cleanup au switch d'épisode arrive APRÈS le re-render :
      // `videoId` épingle la vidéo à laquelle la position appartient. On la
      // résout dans la playlist pour écrire sur la BONNE entrée (la position
      // finale d'un épisode quitté est préservée, jamais attribuée au suivant).
      const target = playlist.videos.find((v) => v.youtube_id === videoId);
      if (!target) return;
      const isCurrent = videoId === currentVideo.youtube_id;
      if (isCurrent && hasTrackedRef.current) {
        updateProgress(target.id, target.youtube_id, currentSeconds);
        return;
      }
      // Premier passage du seuil (ou flush tardif d'un épisode quitté) : `add`
      // upserte avec le snapshot complet (utile pour le rendu local sans
      // re-fetch) et préserve la progression existante côté store.
      const videoIndex = playlist.videos.findIndex((v) => v.youtube_id === target.youtube_id) + 1;
      add({
        videoId: target.id,
        youtubeId: target.youtube_id,
        playlistId: playlist.id,
        videoTitle: target.title,
        videoThumbnail: target.thumbnail_url ?? "",
        videoDurationSeconds: target.duration_seconds,
        epNum: videoIndex,
        totalEpisodes: playlist.videos.length,
        gameSlug: playlist.game.slug ?? "",
        gameName: playlist.game.name,
        creatorName: playlist.creator.name,
        creatorSlug: playlist.creator.slug ?? "",
        creatorAvatarUrl: playlist.creator.avatar_url ?? null,
        progressSeconds: currentSeconds,
      });
      // Le flag « session ouverte » n'appartient qu'à la vidéo courante — un
      // flush tardif de l'épisode précédent ne doit pas le consommer.
      if (isCurrent) hasTrackedRef.current = true;
    },
    [playlist, currentVideo, add, updateProgress],
  );

  // Lecture auto : à la fin d'un épisode, enchaîne le suivant si la préférence
  // est active et qu'il existe une vidéo après la courante. `replace` pour ne
  // pas empiler chaque épisode dans l'historique de navigation (cohérent avec
  // handleSwitch). Le double déclenchement flush/onEnded est neutralisé dans
  // `useVideoTracking` (le flush « ended » désarme le flush forcé du cleanup).
  const handleEnded = useCallback(() => {
    if (!autoplayNext || !playlist) return;
    const idx = playlist.videos.findIndex((v) => v.youtube_id === youtubeId);
    const next = idx >= 0 ? playlist.videos[idx + 1] : undefined;
    if (next) {
      router.replace({
        pathname: "/playlists/[id]/videos/[youtubeId]",
        params: { id: id ?? "", youtubeId: next.youtube_id },
      });
    }
  }, [autoplayNext, playlist, youtubeId, id, router]);

  const { onChangeState, onReady } = useVideoTracking({
    playerRef,
    youtubeId: youtubeId ?? "",
    startSeconds: currentVideo ? resumeFor(currentVideo.youtube_id) : 0,
    onProgress: handleProgress,
    onEnded: handleEnded,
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

  // Snapshot favori (bouton « Ajouter à ma file ») — sauve LA VIDÉO COURANTE
  // (l'épisode regardé), pas la playlist. Forme FavoriteVideo pour rendre la
  // card de l'écran favoris sans re-fetch (path local anonyme) — même
  // construction que la route web `playlists.$id.videos.$youtubeId`.
  const videoFavorite: FavoriteEntry = {
    type: "video",
    targetId: currentVideo.id,
    addedAt: "",
    serverId: null,
    game: null,
    video: {
      id: currentVideo.id,
      youtube_id: currentVideo.youtube_id,
      // Nom de la vidéo = titre YouTube (subtitle) ; fallback title « Épisode N ».
      name: currentVideo.subtitle || currentVideo.title,
      thumbnail_url: currentVideo.thumbnail_url ?? "",
      playlist_id: playlist.id,
      game_name: playlist.game.name,
      game_slug: playlist.game.slug ?? "",
    },
  };

  // Index 1-based de la vidéo courante — eyebrow « Épisode X sur N » (parité
  // web : plus parlant que le titre brut, donne la position dans la série).
  const videoIndex = playlist.videos.findIndex((v) => v.youtube_id === youtubeId) + 1;
  const totalDurationSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);

  // URL canonique web de l'épisode — c'est elle qu'on partage (l'app n'a pas
  // d'universal links ; le web partage la même URL).
  const shareUrl = canonicalUrl(`/playlists/${playlist.id}/videos/${currentVideo.youtube_id}`);
  const shareTitle = `${currentVideo.title} — ${playlist.game.name}`;
  const shareText = `${playlist.creator.name} · ${playlist.game.name}`;
  const handleShare = () => {
    tapLight();
    // iOS : `url` est un champ dédié de la share sheet. Android : seul
    // `message` est partagé → on y intègre l'URL.
    void Share.share(
      Platform.OS === "ios"
        ? { title: shareTitle, message: shareText, url: shareUrl }
        : { title: shareTitle, message: `${shareText}\n${shareUrl}` },
    ).catch(() => undefined);
  };

  // Ouverture externe — l'URL watch?v= ouvre l'app YouTube native si installée.
  const youtubeUrl = `https://www.youtube.com/watch?v=${currentVideo.youtube_id}`;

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

  // Bloc info épisode — partagé portrait/paysage, scrollable (description
  // complète). Ordre identique au web : note RGPD, eyebrow, titre,
  // description, rangée d'actions, puis navigation contextuelle créateur.
  const meta = (
    <View className="px-4 py-3">
      {/* Transparence RGPD : la lecture charge du contenu hébergé par YouTube
          (Google). WebView incognito côté VideoEmbed (mitigation cookies). */}
      <Text className="text-[10px] text-text-dim">
        La vidéo est hébergée par YouTube (Google) et chargée à la lecture.{" "}
        <Text
          accessibilityRole="link"
          onPress={() => {
            tapLight();
            void WebBrowser.openBrowserAsync(`${LEGAL_URLS.privacy}#youtube`);
          }}
          className="underline"
        >
          En savoir plus
        </Text>
        .
      </Text>

      {/* Eyebrow : Épisode X sur N · durée · jeu (pressable → fiche jeu). */}
      <View className="mt-2 flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
        <Text className="font-semibold text-accent-to text-xs uppercase tracking-wider">
          Épisode {videoIndex} sur {playlist.videos.length}
        </Text>
        <Text className="text-text-dim text-xs">·</Text>
        <Text className="text-text-dim text-xs">
          {formatDuration(currentVideo.duration_seconds)}
        </Text>
        <Text className="text-text-dim text-xs">·</Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Voir la fiche de ${playlist.game.name}`}
          onPress={() => {
            tapLight();
            if (playlist.game.slug) router.push(`/games/${playlist.game.slug}`);
          }}
          className="active:opacity-70"
        >
          <Text className="font-semibold text-accent-to text-xs">{playlist.game.name}</Text>
        </Pressable>
      </View>

      {/* Titre de l'épisode. */}
      <Text className="mt-1 font-bold text-base text-text">{currentVideo.title}</Text>

      {/* Description complète (pas de troncature — le bloc est scrollable). */}
      {currentVideo.subtitle ? (
        <Text className="mt-1 text-sm text-text-muted">{currentVideo.subtitle}</Text>
      ) : null}

      {/* Actions row : Lecture auto / Favori / Partager / Sur YouTube /
          Signalement — même rangée que le web. */}
      <View className="mt-3 flex-row flex-wrap items-center gap-2">
        <Pressable
          testID="autoplay-toggle"
          accessibilityRole="button"
          accessibilityState={{ selected: autoplayNext }}
          accessibilityLabel={
            autoplayNext
              ? "Lecture auto activée — désactiver l'enchaînement des épisodes"
              : "Lecture auto désactivée — activer l'enchaînement des épisodes"
          }
          onPress={() => {
            tapLight();
            setAutoplayNext(!autoplayNext);
          }}
          className={`flex-row items-center gap-1.5 rounded-full px-3 py-2 active:opacity-70 ${
            autoplayNext ? "bg-accent-muted/25" : "bg-bg-chip"
          }`}
        >
          <ListVideo
            size={14}
            color={autoplayNext ? colors.accentTo : colors.textMuted}
            strokeWidth={2}
          />
          <Text
            className={`font-semibold text-sm ${autoplayNext ? "text-text" : "text-text-muted"}`}
          >
            Lecture auto{autoplayNext ? " : activée" : " : désactivée"}
          </Text>
        </Pressable>
        <FavoriteButton entry={videoFavorite} variant="pill" />
        <Pressable
          testID="share-video"
          accessibilityRole="button"
          accessibilityLabel="Partager la vidéo"
          onPress={handleShare}
          className="flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-2 active:opacity-70"
        >
          <Share2 size={14} color={colors.text} strokeWidth={2} />
          <Text className="font-semibold text-sm text-text">Partager</Text>
        </Pressable>
        <Pressable
          testID="open-youtube"
          accessibilityRole="link"
          accessibilityLabel="Ouvrir la vidéo sur YouTube"
          onPress={() => {
            tapLight();
            void Linking.openURL(youtubeUrl);
          }}
          className="flex-row items-center gap-1.5 rounded-full bg-bg-chip px-3 py-2 active:opacity-70"
        >
          <ExternalLink size={14} color={colors.text} strokeWidth={2} />
          <Text className="font-semibold text-sm text-text">Sur YouTube</Text>
        </Pressable>
        <ReportButton target={{ kind: "video", id: currentVideo.id, label: currentVideo.title }} />
      </View>

      {/* Navigation contextuelle : ligne créateur pressable → fiche créateur. */}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Voir le profil de ${playlist.creator.name}`}
        onPress={() => {
          tapLight();
          if (playlist.creator.slug) router.push(`/creators/${playlist.creator.slug}`);
        }}
        className="mt-3 flex-row items-center gap-2 self-start active:opacity-70"
      >
        <CreatorAvatar
          name={playlist.creator.name}
          avatarUrl={playlist.creator.avatar_url}
          size={28}
        />
        <View>
          <Text className="font-semibold text-sm text-text">{playlist.creator.name}</Text>
          <Text className="text-text-dim text-xs">
            {playlist.videos.length} vidéo{playlist.videos.length > 1 ? "s" : ""} ·{" "}
            {formatDurationLong(totalDurationSeconds)}
          </Text>
        </View>
      </Pressable>
    </View>
  );

  const stackedList = (
    <VideoStackedList
      videos={playlist.videos}
      currentVideoId={currentVideo.youtube_id}
      onSelect={handleSwitch}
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
            playerRef={playerRef}
            onChangeState={onChangeState}
            onReady={onReady}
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
          playerRef={playerRef}
          onChangeState={onChangeState}
          onReady={onReady}
        />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
        {meta}
        <View className="px-3 pb-3">{stackedList}</View>
      </ScrollView>
    </View>
  );
}
