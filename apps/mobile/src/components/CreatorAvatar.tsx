import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

interface CreatorAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}

export function CreatorAvatar({ name, avatarUrl, size = 40 }: CreatorAvatarProps) {
  const colors = useColors();

  if (avatarUrl) {
    return (
      <Image
        source={avatarUrl}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
        transition={200}
        cachePolicy="memory-disk"
        accessibilityLabel={name}
      />
    );
  }

  const initial = name.slice(0, 1).toUpperCase();
  const innerSize = size - 4;

  return (
    <LinearGradient
      colors={[...GRADIENT_COLORS]}
      start={GRADIENT_START}
      end={GRADIENT_END}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.bgElevated,
        }}
      >
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: size * 0.42 }}>
          {initial}
        </Text>
      </View>
    </LinearGradient>
  );
}
