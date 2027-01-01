import type { FavoriteEntry } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { canonicalUrl, LEGAL_URLS } from "@gamestackr/constants";
import { formatDuration, formatDurationLong } from "@gamestackr/utils";
import * as WebBrowser from "expo-web-browser";
import { ExternalLink, ListVideo, Share2 } from "lucide-react-native";
import { Linking, Platform, Pressable, Share, Text, View } from "react-native";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ReportButton } from "@/feedback/ReportButton";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

interface EpisodeDetailsProps {
  playlist: components["schemas"]["Playlist"];
  currentVideo: components["schemas"]["Video"];
  videoIndex: number;
  autoplayNext: boolean;
  toggleAutoplay: () => void;
  onOpenGame: (slug: string) => void;
  onOpenCreator: (slug: string) => void;
}

export function EpisodeDetails({
  playlist,
  currentVideo,
  videoIndex,
  autoplayNext,
  toggleAutoplay,
  onOpenGame,
  onOpenCreator,
}: EpisodeDetailsProps) {
  const colors = useColors();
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

  return (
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
            if (playlist.game.slug) onOpenGame(playlist.game.slug);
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
            toggleAutoplay();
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
          if (playlist.creator.slug) onOpenCreator(playlist.creator.slug);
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
}
