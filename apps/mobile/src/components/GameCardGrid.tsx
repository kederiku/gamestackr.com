import type { components } from "@gamestackr/api-types";
import { useRouter } from "expo-router";
import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { GameImage } from "./GameImage";

type Asset = components["schemas"]["Asset"];

interface GameCardGridProps {
  slug: string;
  name: string;
  assets?: Asset[];
  width: number;
}

function GameCardGridComponent({ slug, name, assets, width }: GameCardGridProps) {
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
      unstable_pressDelay={0}
      style={{ width }}
      className="active:opacity-70"
    >
      <GameImage slug={slug} name={name} assets={assets} aspectRatio="portrait" />
      <View className="mt-2">
        <Text numberOfLines={2} ellipsizeMode="tail" className="font-medium text-sm text-text">
          {name}
        </Text>
      </View>
    </Pressable>
  );
}

export const GameCardGrid = memo(GameCardGridComponent);
