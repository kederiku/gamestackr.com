import type { components } from "@gamestackr/api-types";
import { useRouter } from "expo-router";
import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];

interface GameCardProps {
  slug: string;
  name: string;
  assets?: Asset[];
  /** Largeur de la carte en pts. Sert aussi de `targetWidth` pour l'image
   *  → on demande la variante adaptée à la taille d'affichage réelle. */
  width?: number;
  /** Nombre de lignes pour le titre. 1 = carousel (titre court tronqué),
   *  2 = grille (titre long sur deux lignes). */
  nameLines?: 1 | 2;
}

function GameCardComponent({ slug, name, assets, width = 140, nameLines = 1 }: GameCardProps) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ouvrir ${name}`}
      accessibilityHint="Affiche la fiche détaillée du jeu"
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
      <GameImage
        slug={slug}
        name={name}
        assets={assets}
        aspectRatio="portrait"
        targetWidth={width}
      />
      <View className="mt-2">
        <Text numberOfLines={nameLines} className="font-medium text-sm text-text">
          {name}
        </Text>
      </View>
    </Pressable>
  );
}

export const GameCard = memo(GameCardComponent);
