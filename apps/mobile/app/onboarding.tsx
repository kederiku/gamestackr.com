import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Compass, Gamepad2, Sparkles } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GradientButton } from "@/components/GradientButton";
import { tapLight } from "@/lib/haptics";
import { usePreferencesStore } from "@/lib/preferences";
import {
  GRADIENT_COLORS_DARK,
  GRADIENT_COLORS_LIGHT,
  GRADIENT_END,
  GRADIENT_START,
} from "@/lib/theme";
import { useColors, useEffectiveColorScheme } from "@/lib/useThemeSync";

interface Slide {
  icon: LucideIcon;
  title: string;
  description: string;
}

const SLIDES: Slide[] = [
  {
    icon: Gamepad2,
    title: "Bienvenue sur Gamestackr",
    description: "Trouvez et regardez les let's play de vos jeux préférés, en quelques clics.",
  },
  {
    icon: Compass,
    title: "Découvrez sans compte",
    description:
      "Parcourez librement le catalogue, explorez les jeux et regardez les playlists des créateurs.",
  },
  {
    icon: Sparkles,
    title: "Prêt à explorer ?",
    description:
      "Commencez tout de suite — vous pourrez créer un compte plus tard pour personnaliser votre expérience.",
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const colors = useColors();
  const scheme = useEffectiveColorScheme();
  const gradientColors = scheme === "dark" ? GRADIENT_COLORS_DARK : GRADIENT_COLORS_LIGHT;
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<Slide>>(null);
  const setOnboardingCompleted = usePreferencesStore((s) => s.setOnboardingCompleted);

  const isLast = index === SLIDES.length - 1;

  const finish = async () => {
    tapLight();
    await setOnboardingCompleted(true);
    router.replace("/(app)/(tabs)");
  };

  const next = () => {
    tapLight();
    if (isLast) {
      void finish();
      return;
    }
    listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const newIndex = Math.round(e.nativeEvent.contentOffset.x / width);
    if (newIndex !== index) setIndex(newIndex);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top", "bottom"]}>
      {/* Header : skip */}
      <View className="flex-row justify-end px-4 pt-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Passer l'introduction"
          onPress={() => void finish()}
          className="rounded-full px-3 py-2 active:opacity-70"
        >
          <Text className="font-medium text-sm text-text-muted">Passer</Text>
        </Pressable>
      </View>

      {/* Slides */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(_, i) => String(i)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        renderItem={({ item }) => {
          const Icon = item.icon;
          return (
            <View style={{ width }} className="items-center justify-center px-8">
              <LinearGradient
                colors={[...gradientColors]}
                start={GRADIENT_START}
                end={GRADIENT_END}
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 60,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 32,
                }}
              >
                <View className="size-[108px] items-center justify-center rounded-full bg-bg">
                  <Icon size={48} color={colors.accentTo} strokeWidth={1.8} />
                </View>
              </LinearGradient>
              <Text className="text-center font-bold text-3xl text-text">{item.title}</Text>
              <Text className="mt-4 max-w-sm text-center text-base text-text-muted leading-6">
                {item.description}
              </Text>
            </View>
          );
        }}
      />

      {/* Pagination dots */}
      <View className="flex-row items-center justify-center gap-2 pb-8">
        {SLIDES.map((_, i) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: pagination dots ordered + stable
            key={i}
            className={`h-2 rounded-full ${i === index ? "w-6 bg-accent" : "w-2 bg-bg-chip"}`}
          />
        ))}
      </View>

      {/* Bouton */}
      <View className="px-6 pb-6">
        <GradientButton label={isLast ? "Commencer" : "Suivant"} onPress={next} />
      </View>
    </SafeAreaView>
  );
}
