import type { components } from "@gamestackr/api-types";
import { CATEGORY_LABELS } from "@gamestackr/utils";
import { useRouter } from "expo-router";
import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "@/api/queries";
import { tapLight } from "@/lib/haptics";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];
type CategoryEnum = components["schemas"]["CategoryEnum"];

interface GameCardProps {
  slug: string;
  name: string;
  assets?: Asset[];
  /** Année de sortie — strip discrète bas-gauche du poster (parité web). */
  year?: number | null;
  /** Catégorie du jeu — chip haut-droite. `CATEGORY_LABELS` omet MAIN_GAME :
   *  pas de chip pour un jeu principal, seulement DLC/Extension/Remake/Collection. */
  category?: CategoryEnum | null;
  /** Largeur de la carte en pts. Sert aussi de `targetWidth` pour l'image
   *  → on demande la variante adaptée à la taille d'affichage réelle. */
  width?: number;
  /** Nombre de lignes pour le titre. 1 = carousel (titre court tronqué),
   *  2 = grille (titre long sur deux lignes). */
  nameLines?: 1 | 2;
}

function GameCardComponent({
  slug,
  name,
  assets,
  year,
  category,
  width = 140,
  nameLines = 1,
}: GameCardProps) {
  const router = useRouter();
  const prefetch = api.usePrefetchGame();
  const categoryLabel = category ? CATEGORY_LABELS[category] : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ouvrir ${name}`}
      accessibilityHint="Affiche la fiche détaillée du jeu"
      // Équivalent tactile du prefetch web au hover/focus : la fiche se charge
      // en cache dès le touch-down → navigation instantanée au release. Avec
      // unstable_pressDelay={0}, onPressIn part aussi sur les touch-downs qui
      // deviennent des scrolls — tradeoff accepté (React Query dédup + staleTime
      // catalog rendent les prefetches parasites bon marché).
      onPressIn={() => prefetch(slug)}
      onPress={() => {
        tapLight();
        router.push(`/games/${slug}`);
      }}
      // Pressable retarde onPressIn de ~130ms par défaut quand le composant
      // est dans un ScrollView/FlatList pour laisser la priorité au scroll
      // gesture. On l'annule pour un feedback opacity immédiat (acceptable
      // car le swipe horizontal du carousel reste capté par la FlatList parent).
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

        {/* Chip catégorie haut-droite — rendu seulement si la catégorie a un
         *  libellé (CATEGORY_LABELS omet MAIN_GAME). Pas de backdrop-blur en
         *  RN : fond noir un peu plus opaque que le web pour rester lisible. */}
        {categoryLabel ? (
          <View className="absolute top-1.5 right-1.5 rounded-full bg-black/60 px-1.5 py-0.5">
            <Text className="font-medium text-[10px] text-white uppercase tracking-wide">
              {categoryLabel}
            </Text>
          </View>
        ) : null}

        {/* Strip année bas-gauche (parité web) — affichée seulement si connue. */}
        {year ? (
          <View className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-1.5 py-0.5">
            <Text className="font-mono text-[10px] text-white">{year}</Text>
          </View>
        ) : null}
      </View>
      <View className="mt-2">
        <Text numberOfLines={nameLines} className="font-medium text-sm text-text">
          {name}
        </Text>
      </View>
    </Pressable>
  );
}

export const GameCard = memo(GameCardComponent);
