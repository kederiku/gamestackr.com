import { colorFromString } from "@gamestackr/utils";
import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";

interface PlaceholderImageProps {
  slug: string;
  name: string;
  aspectRatio?: "portrait" | "landscape" | "square";
  className?: string;
}

const ASPECT_CLASSES: Record<NonNullable<PlaceholderImageProps["aspectRatio"]>, string> = {
  portrait: "aspect-[2/3]",
  landscape: "aspect-[16/9]",
  square: "aspect-square",
};

export function PlaceholderImage({
  slug,
  name,
  aspectRatio = "portrait",
  className,
}: PlaceholderImageProps) {
  const colors = colorFromString(slug);

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Jaquette ${name}`}
      className={`overflow-hidden rounded-lg ${ASPECT_CLASSES[aspectRatio]} ${className ?? ""}`}
    >
      <LinearGradient
        colors={[colors.from, colors.to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 12 }}
      >
        <Text
          numberOfLines={3}
          className="text-center font-bold text-white text-lg"
          style={{ textShadowColor: "rgba(0,0,0,0.5)", textShadowRadius: 4 }}
        >
          {name}
        </Text>
      </LinearGradient>
    </View>
  );
}
