import { Image } from "expo-image";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, Text, useWindowDimensions, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";

export interface LightboxCover {
  url: string;
  type: string;
  alt?: string | null;
}

interface CoverLightboxProps {
  covers: LightboxCover[];
  initialIndex?: number;
  open: boolean;
  onClose: () => void;
}

const TYPE_LABELS: Record<string, string> = {
  COVER_FRONT: "Recto",
  COVER_BACK: "Verso",
  COVER_SLIPCASE: "Étui",
  COVER_DISC: "Disque",
};

// Seuils swipe : distance (px) OU velocity (px/s) — l'un suffit. Threshold X
// plus petit (80 / 500) car le geste horizontal est natif et attendu ;
// threshold Y plus large (120 / 800) pour éviter les dismiss accidentels.
const SWIPE_X_DIST = 80;
const SWIPE_X_VELOCITY = 500;
const DISMISS_Y_DIST = 120;
const DISMISS_Y_VELOCITY = 800;

export function CoverLightbox({ covers, initialIndex = 0, open, onClose }: CoverLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotionEnabled();

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (open) {
      setIndex(initialIndex);
      translateX.value = 0;
      translateY.value = 0;
    }
  }, [open, initialIndex, translateX, translateY]);

  const next = useCallback(() => {
    if (covers.length === 0) return;
    tapLight();
    setIndex((i) => (i + 1) % covers.length);
  }, [covers.length]);

  const prev = useCallback(() => {
    if (covers.length === 0) return;
    tapLight();
    setIndex((i) => (i - 1 + covers.length) % covers.length);
  }, [covers.length]);

  // Pan gesture : swipe horizontal → change de cover ; swipe vertical → close.
  // Le geste vertical est prioritaire si la composante Y domine, pour matcher
  // le pattern Photos iOS (drag-down to dismiss).
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      "worklet";
      translateX.value = e.translationX;
      translateY.value = e.translationY;
    })
    .onEnd((e) => {
      "worklet";
      const { translationX: tx, translationY: ty, velocityX: vx, velocityY: vy } = e;
      const verticalDominates = Math.abs(ty) > Math.abs(tx);
      if (
        verticalDominates &&
        (Math.abs(ty) > DISMISS_Y_DIST || Math.abs(vy) > DISMISS_Y_VELOCITY)
      ) {
        runOnJS(onClose)();
        translateX.value = 0;
        translateY.value = 0;
        return;
      }
      if (covers.length > 1) {
        if (tx < -SWIPE_X_DIST || vx < -SWIPE_X_VELOCITY) {
          runOnJS(next)();
          if (reduceMotion) {
            translateX.value = 0;
            translateY.value = 0;
          } else {
            translateX.value = withSpring(0, { damping: 18, stiffness: 180 });
            translateY.value = withSpring(0, { damping: 18, stiffness: 180 });
          }
          return;
        }
        if (tx > SWIPE_X_DIST || vx > SWIPE_X_VELOCITY) {
          runOnJS(prev)();
          if (reduceMotion) {
            translateX.value = 0;
            translateY.value = 0;
          } else {
            translateX.value = withSpring(0, { damping: 18, stiffness: 180 });
            translateY.value = withSpring(0, { damping: 18, stiffness: 180 });
          }
          return;
        }
      }
      if (reduceMotion) {
        translateX.value = 0;
        translateY.value = 0;
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 180 });
        translateY.value = withSpring(0, { damping: 18, stiffness: 180 });
      }
    });

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
  }));

  // Backdrop noir : opacity diminue avec le drag vertical (feedback dismiss).
  const backdropStyle = useAnimatedStyle(() => {
    const dist = Math.abs(translateY.value);
    const opacity = Math.max(0.4, 0.95 - dist / 400);
    return { opacity };
  });

  const cover = covers[index];

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/* RN Modal crée un root séparé sur iOS — sans GestureHandlerRootView
          ici, le Pan ne reçoit aucun event (piège connu gesture-handler). */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "black",
            },
            backdropStyle,
          ]}
        />
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Fermer la galerie"
          accessibilityHint="Touchez hors de la cover pour fermer"
          className="flex-1"
        >
          {cover ? (
            <View className="flex-1 items-center justify-center">
              {/* Close */}
              <Pressable
                onPress={onClose}
                hitSlop={12}
                className="absolute top-12 right-4 z-10 size-11 items-center justify-center rounded-full bg-white/10"
                accessibilityRole="button"
                accessibilityLabel="Fermer"
              >
                <X size={22} color="white" strokeWidth={2.5} />
              </Pressable>

              {/* Cover label */}
              <View className="absolute top-12 left-4 z-10 rounded-full bg-white/10 px-3 py-1.5">
                <Text className="text-sm text-white">
                  {TYPE_LABELS[cover.type] ?? cover.type} ({index + 1}/{covers.length})
                </Text>
              </View>

              {/* Prev / Next : conservés en fallback (accessibility, web,
                  utilisateurs préférant les boutons aux gestes). */}
              {covers.length > 1 ? (
                <>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      prev();
                    }}
                    hitSlop={12}
                    className="absolute left-4 z-10 size-12 items-center justify-center rounded-full bg-white/10"
                    accessibilityRole="button"
                    accessibilityLabel="Cover précédente"
                  >
                    <ChevronLeft size={28} color="white" strokeWidth={2.5} />
                  </Pressable>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      next();
                    }}
                    hitSlop={12}
                    className="absolute right-4 z-10 size-12 items-center justify-center rounded-full bg-white/10"
                    accessibilityRole="button"
                    accessibilityLabel="Cover suivante"
                  >
                    <ChevronRight size={28} color="white" strokeWidth={2.5} />
                  </Pressable>
                </>
              ) : null}

              <GestureDetector gesture={pan}>
                <Animated.View style={imageStyle}>
                  <Image
                    source={{ uri: cover.url }}
                    style={{ width: width * 0.9, height: height * 0.8 }}
                    contentFit="contain"
                    transition={150}
                  />
                </Animated.View>
              </GestureDetector>
            </View>
          ) : null}
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}
