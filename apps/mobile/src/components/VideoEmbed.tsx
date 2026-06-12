import { AlertTriangle } from "lucide-react-native";
import { type RefObject, useState } from "react";
import { Pressable, Text, View } from "react-native";
import YoutubeIframe, { type YoutubeIframeRef } from "react-native-youtube-iframe";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

interface VideoEmbedProps {
  youtubeId: string;
  /** Largeur du player (en pixels). À calculer depuis useWindowDimensions. */
  width: number;
  /** Hauteur du player (en pixels). Idéalement width × 9/16 pour respecter le ratio 16:9. */
  height: number;
  /** Ref forwardée au player — donne `getCurrentTime`/`getDuration`/`seekTo`
   *  (suivi de lecture, cf. `useVideoTracking`). Optionnel : sans tracking, le
   *  player reste purement présentationnel. */
  playerRef?: RefObject<YoutubeIframeRef | null>;
  /** Callback d'état du player (`playing`/`paused`/`ended`…) — branché sur
   *  `useVideoTracking.onChangeState` quand le suivi est actif. */
  onChangeState?: (state: string) => void;
  /** Player prêt — `useVideoTracking.onReady` (applique le seek de reprise). */
  onReady?: () => void;
}

/**
 * Player YouTube intégré (autoplay direct). Utilisé sur la page Video Player.
 * Pas de pattern thumbnail/lazy : le user a déjà cliqué pour arriver ici, donc
 * on lance la lecture immédiatement.
 *
 * Affiche un fallback visuel si la vidéo est indisponible (ID invalide,
 * embed bloqué, etc.) au lieu de laisser un écran noir indéfiniment.
 */
export function VideoEmbed({
  youtubeId,
  width,
  height,
  playerRef,
  onChangeState,
  onReady,
}: VideoEmbedProps) {
  const colors = useColors();
  const [hasError, setHasError] = useState(false);

  // Reset on prop change : quand on passe à une autre vidéo (router.replace avec
  // un nouveau youtubeId sans démontage du composant), on réinitialise l'état
  // d'erreur pour retenter la lecture au lieu d'afficher directement le fallback.
  const [lastYoutubeId, setLastYoutubeId] = useState(youtubeId);
  if (youtubeId !== lastYoutubeId) {
    setLastYoutubeId(youtubeId);
    setHasError(false);
  }

  if (hasError) {
    return (
      <View
        style={{ width, height }}
        className="items-center justify-center overflow-hidden rounded-xl bg-bg-elevated"
      >
        <AlertTriangle size={32} color={colors.textMuted} strokeWidth={1.5} />
        <Text className="mt-2 px-4 text-center font-semibold text-text">Vidéo indisponible</Text>
        <Text className="mt-1 px-4 text-center text-text-muted text-xs">
          Cette vidéo ne peut pas être lue ici (lien invalide ou embed désactivé).
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Réessayer la lecture de la vidéo"
          onPress={() => {
            tapLight();
            setHasError(false);
          }}
          className="mt-3 rounded-full bg-bg-chip px-4 py-2 active:opacity-70"
        >
          <Text className="font-semibold text-sm text-text">Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ width, height }} className="overflow-hidden rounded-xl bg-black">
      <YoutubeIframe
        ref={playerRef}
        videoId={youtubeId}
        width={width}
        height={height}
        play
        onError={() => setHasError(true)}
        onReady={onReady}
        onChangeState={onChangeState}
        webViewProps={{
          allowsInlineMediaPlayback: true,
          mediaPlaybackRequiresUserAction: false,
          // Mitigation RGPD : la lib ne supporte pas le domaine youtube-nocookie
          // (l'embed reste sur youtube.com) — la WebView éphémère évite au moins
          // de persister les cookies YouTube dans le storage de l'app.
          incognito: true,
        }}
      />
    </View>
  );
}
