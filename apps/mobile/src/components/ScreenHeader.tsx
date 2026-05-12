import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

interface ScreenHeaderProps {
  title?: string;
  showBack?: boolean;
  transparent?: boolean;
  /** Si fourni (avec `transparent`), le header devient parallax : fond
   *  transparent en haut (zone hero) puis fade vers `bg-bg` + apparition du
   *  titre quand l'utilisateur scroll au-delà de `revealAt`. */
  scrollY?: SharedValue<number>;
  /** Offset (px) auquel le header devient totalement opaque + le titre
   *  apparaît. Ignoré si `scrollY` n'est pas fourni. Default 200. */
  revealAt?: number;
}

const REVEAL_AT_DEFAULT = 200;

export function ScreenHeader({
  title,
  showBack = false,
  transparent = false,
  scrollY,
  revealAt = REVEAL_AT_DEFAULT,
}: ScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isParallax = transparent && scrollY !== undefined;

  // Worklet : interpole l'opacité du fond entre 0 (top) et 1 (revealAt).
  const backgroundStyle = useAnimatedStyle(() => {
    if (!scrollY) return { opacity: 0 };
    const opacity = interpolate(
      scrollY.value,
      [revealAt * 0.4, revealAt],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return { opacity };
  });

  // Le titre apparaît plus tard (après le fond) pour éviter le pop visuel.
  const titleStyle = useAnimatedStyle(() => {
    if (!scrollY) return { opacity: 0 };
    const opacity = interpolate(
      scrollY.value,
      [revealAt * 0.7, revealAt],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return { opacity };
  });

  return (
    <View
      className={`flex-row items-center px-4 ${transparent ? "" : "bg-bg"}`}
      style={
        transparent
          ? {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 10,
              paddingTop: insets.top + 12,
              paddingBottom: 12,
            }
          : { paddingTop: insets.top + 12, paddingBottom: 12 }
      }
    >
      {/* Fond animé (parallax mode uniquement) : superposé en absolute pour
          ne pas perturber le layout flex-row. Couleur theme-aware via colors.bg
          au lieu de className car NativeWind ne joue pas bien avec les
          animated styles dynamiques. */}
      {isParallax ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: colors.bg,
              borderBottomWidth: 1,
              borderBottomColor: colors.bgDivider,
            },
            backgroundStyle,
          ]}
        />
      ) : null}

      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => {
            tapLight();
            // Si l'écran est entré directement (deep link, restauration
            // d'état nav, /login en root…), router.back() throw
            // « GO_BACK was not handled ». On retombe sur la home.
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(app)/(tabs)");
            }
          }}
          className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-black/50 active:opacity-70"
        >
          <ChevronLeft size={24} color="white" strokeWidth={2.5} />
        </Pressable>
      ) : null}

      {/* Titre statique (mode non-parallax) ou animé (mode parallax). */}
      {title && !isParallax ? (
        <Text numberOfLines={1} className="flex-1 font-bold text-text text-xl">
          {title}
        </Text>
      ) : null}
      {title && isParallax ? (
        <Animated.Text
          numberOfLines={1}
          style={[{ color: colors.text }, titleStyle]}
          className="flex-1 font-bold text-xl"
        >
          {title}
        </Animated.Text>
      ) : null}
    </View>
  );
}
