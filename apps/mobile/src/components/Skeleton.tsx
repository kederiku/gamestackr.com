import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { type LayoutChangeEvent, View, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { ANIMATION_DURATIONS } from "@/lib/theme";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { useColors } from "@/lib/useThemeSync";

interface SkeletonProps {
  className?: string;
  style?: ViewStyle;
}

/**
 * Bloc gris avec shimmer (vague qui passe) pour les loading states.
 * Mesure sa largeur au layout pour caler la translation du gradient.
 *
 * Si l'utilisateur a activé "Réduire les animations" en accessibility, on
 * skippe la boucle infinie du shimmer (peut provoquer un malaise vestibulaire).
 * Le bloc reste visible sans animation.
 */
export function Skeleton({ className, style }: SkeletonProps) {
  const colors = useColors();
  const reduceMotion = useReduceMotionEnabled();
  const [width, setWidth] = useState(0);
  const translateX = useSharedValue(-1);

  useEffect(() => {
    // reduce-motion : on annule la boucle en cours (sinon le worklet continue
    // de tourner en fond → CPU/batterie, et un re-toggle empilerait un 2e
    // withRepeat sur la même SharedValue).
    if (reduceMotion) {
      cancelAnimation(translateX);
      return;
    }
    translateX.value = withRepeat(
      withTiming(1, { duration: ANIMATION_DURATIONS.slow, easing: Easing.inOut(Easing.ease) }),
      -1,
      false,
    );
    return () => cancelAnimation(translateX);
  }, [translateX, reduceMotion]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value * width }],
  }));

  return (
    <View
      onLayout={onLayout}
      style={[{ backgroundColor: colors.bgChip, overflow: "hidden" }, style]}
      className={`rounded-lg ${className ?? ""}`}
    >
      {width > 0 && !reduceMotion ? (
        <Animated.View
          style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width }, shimmerStyle]}
        >
          <LinearGradient
            colors={["transparent", "rgba(255,255,255,0.08)", "transparent"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

interface SkeletonCardProps {
  width: number;
}

/** Squelette d'une card portrait. */
export function SkeletonCard({ width }: SkeletonCardProps) {
  return (
    <View style={{ width }}>
      <Skeleton className="aspect-[2/3] rounded-lg" />
      <Skeleton style={{ marginTop: 8, height: 14, borderRadius: 4 }} />
    </View>
  );
}
