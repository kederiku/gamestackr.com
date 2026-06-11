import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { type LayoutChangeEvent, Pressable, Text, View } from "react-native";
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
  /** Slot custom pour le titre (avatar + nom, badge, etc.). Si fourni, remplace
   *  le rendu texte de `title`. Soumis à la même animation parallax que
   *  `title` quand `scrollY` est fourni. */
  titleNode?: ReactNode;
  /** Slot custom à droite du header (bouton action, icône, etc.). Suit la
   *  même animation parallax que le titre (fade in à `revealAt`). */
  trailingNode?: ReactNode;
  showBack?: boolean;
  /**
   * Style du bouton retour :
   * - 'solid' (défaut) : fond `bg-bg-chip` arrondi — adapté aux fonds bg-bg
   *   solides (écrans auth, listes, modales).
   * - 'overlay' : fond `bg-black/50` — adapté aux fonds hero immersifs
   *   (game detail, studio hero). Utilisé en parallax avec `transparent`.
   */
  backVariant?: "solid" | "overlay";
  transparent?: boolean;
  /** Si fourni (avec `transparent`), le header devient parallax : fond
   *  transparent en haut (zone hero) puis fade vers `bg-bg` + apparition du
   *  titre quand l'utilisateur scroll au-delà de `revealAt`. */
  scrollY?: SharedValue<number>;
  /** Offset (px) auquel le header devient totalement opaque + le titre
   *  apparaît. Ignoré si `scrollY` n'est pas fourni. Default 200. */
  revealAt?: number;
  /** Callback appelé avec la hauteur rendue (mesurée) du header. Utile pour
   *  positionner du contenu juste en-dessous (ex: tablist sticky du
   *  game-detail). */
  onHeightChange?: (height: number) => void;
}

const REVEAL_AT_DEFAULT = 200;

export function ScreenHeader({
  title,
  titleNode,
  trailingNode,
  showBack = false,
  backVariant = "solid",
  transparent = false,
  scrollY,
  revealAt = REVEAL_AT_DEFAULT,
  onHeightChange,
}: ScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const isParallax = transparent && scrollY !== undefined;

  const handleLayout = onHeightChange
    ? (e: LayoutChangeEvent) => onHeightChange(e.nativeEvent.layout.height)
    : undefined;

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
      onLayout={handleLayout}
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
          className={`mr-3 h-11 w-11 items-center justify-center rounded-full active:opacity-70 ${
            backVariant === "overlay" ? "bg-black/50" : "bg-bg-chip"
          }`}
        >
          <ChevronLeft
            size={24}
            color={backVariant === "overlay" ? "white" : colors.textMuted}
            strokeWidth={2.5}
          />
        </Pressable>
      ) : null}

      {/* Titre / titleNode : statique (mode non-parallax) ou animé fade-in
          (mode parallax). titleNode prend la priorité sur title si fourni. */}
      {titleNode && !isParallax ? <View className="flex-1">{titleNode}</View> : null}
      {titleNode && isParallax ? (
        <Animated.View style={[{ flex: 1 }, titleStyle]}>{titleNode}</Animated.View>
      ) : null}
      {!titleNode && title && !isParallax ? (
        <Text numberOfLines={1} className="flex-1 font-bold text-text text-xl">
          {title}
        </Text>
      ) : null}
      {!titleNode && title && isParallax ? (
        <Animated.Text
          numberOfLines={1}
          style={[{ color: colors.text }, titleStyle]}
          className="flex-1 font-bold text-xl"
        >
          {title}
        </Animated.Text>
      ) : null}

      {/* Trailing slot (boutons action, etc.). Fade-in synchro avec le titre
          en mode parallax — apparaît au même moment que le titre pour la
          cohérence visuelle. */}
      {trailingNode && !isParallax ? <View className="ml-3">{trailingNode}</View> : null}
      {trailingNode && isParallax ? (
        <Animated.View style={[{ marginLeft: 12 }, titleStyle]}>{trailingNode}</Animated.View>
      ) : null}
    </View>
  );
}
