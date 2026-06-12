import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { useRouter } from "expo-router";
import { Play } from "lucide-react-native";
import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { GameImage } from "../GameImage";

type Asset = components["schemas"]["Asset"];
type CategoryEnum = components["schemas"]["CategoryEnum"];

interface LetsPlayCardProps {
  slug: string;
  name: string;
  assets?: Asset[];
  /** Année de sortie — strip discrète bas-gauche du poster (parité web). */
  year?: number | null;
  /** Catégorie du jeu — chip haut-droite. `CATEGORY_LABELS` omet MAIN_GAME. */
  category?: CategoryEnum | null;
  /** ID de la playlist source — sert à construire l'URL du lecteur. */
  playlistId: number;
  /** YouTube ID de la 1ʳᵉ vidéo de la playlist (ordre ascendant). */
  firstVideoYoutubeId: string;
  width?: number;
}

/**
 * Variante de GameCard pour les rangs Tendances / Creator : tap = ouverture
 * directe de la 1ʳᵉ vidéo du let's play, pas de la fiche jeu (miroir de
 * `apps/web/src/components/LetsPlayCard.tsx`).
 *
 * Même poster 2:3 que GameCard, MAIS une pastille de lecture centrée —
 * toujours visible en touch (pas de hover) — signale qu'il s'agit d'une
 * VIDÉO, pas d'une fiche jeu statique.
 */
function LetsPlayCardImpl({
  slug,
  name,
  assets,
  year,
  category,
  playlistId,
  firstVideoYoutubeId,
  width = 140,
}: LetsPlayCardProps) {
  const router = useRouter();
  const categoryLabel = category ? CATEGORY_LABELS[category] : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Regarder le let's play de ${name}`}
      accessibilityHint="Ouvre le lecteur vidéo sur le premier épisode"
      onPress={() => {
        tapLight();
        router.push({
          pathname: "/playlists/[id]/videos/[youtubeId]",
          params: { id: String(playlistId), youtubeId: firstVideoYoutubeId },
        });
      }}
      unstable_pressDelay={0}
      style={{ width }}
      className="active:opacity-70"
    >
      <View className="relative">
        <GameImage
          slug={slug}
          name={name}
          assets={assets}
          aspectRatio="portrait"
          targetWidth={width}
        />

        {/* Pastille de lecture centrée — toujours visible (seul indice qu'on
         *  ouvre une vidéo, pas une fiche jeu). */}
        <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
          <View className="size-11 items-center justify-center rounded-full bg-black/60">
            <Play size={18} color="white" strokeWidth={0} fill="white" style={{ marginLeft: 2 }} />
          </View>
        </View>

        {categoryLabel ? (
          <View className="absolute top-1.5 right-1.5 rounded-full bg-black/60 px-1.5 py-0.5">
            <Text className="font-medium text-[10px] text-white uppercase tracking-wide">
              {categoryLabel}
            </Text>
          </View>
        ) : null}

        {year ? (
          <View className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-1.5 py-0.5">
            <Text className="font-mono text-[10px] text-white">{year}</Text>
          </View>
        ) : null}
      </View>
      <View className="mt-2">
        <Text numberOfLines={1} className="font-medium text-sm text-text">
          {name}
        </Text>
      </View>
    </Pressable>
  );
}

export const LetsPlayCard = memo(LetsPlayCardImpl);
