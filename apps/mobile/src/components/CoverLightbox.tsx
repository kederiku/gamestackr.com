import { COVER_TYPE_LABELS } from "@gamestackr/constants";
import { Image } from "expo-image";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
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

// Seuils swipe : distance (px) OU velocity (px/s) — l'un suffit. Threshold X
// plus petit (80 / 500) car le geste horizontal est natif et attendu ;
// threshold Y plus large (120 / 800) pour éviter les dismiss accidentels.
const SWIPE_X_DIST = 80;
const SWIPE_X_VELOCITY = 500;
const DISMISS_Y_DIST = 120;
const DISMISS_Y_VELOCITY = 800;

// Zoom : bornes du pinch + cible du double-tap (pattern Photos iOS).
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
// Marge de tolérance : un scale résiduel d'animation (1.0000001) ne doit pas
// être traité comme « zoomé ».
const ZOOMED_EPSILON = 1.01;

const SPRING = { damping: 18, stiffness: 180 };

export type LightboxPanIntent = "dismiss" | "next" | "prev" | "settle" | "pan-zoom";

/**
 * Décision au release du pan — extraite en fonction pure (worklet) pour être
 * testable hors gestuel : le zoom ne doit PAS avaler le dismiss quand on est
 * dézoomé, et inversement un drag zoomé repositionne l'image au lieu de
 * fermer/naviguer.
 */
export function resolveLightboxPanIntent(params: {
  scale: number;
  translationX: number;
  translationY: number;
  velocityX: number;
  velocityY: number;
  coversCount: number;
}): LightboxPanIntent {
  "worklet";
  const { scale, translationX: tx, translationY: ty, velocityX: vx, velocityY: vy } = params;
  // Zoomé : le drag déplace l'image dans le cadre — jamais de dismiss ni de
  // swipe (ils redeviennent actifs une fois revenu à l'échelle 1).
  if (scale > ZOOMED_EPSILON) return "pan-zoom";
  const verticalDominates = Math.abs(ty) > Math.abs(tx);
  if (verticalDominates && (Math.abs(ty) > DISMISS_Y_DIST || Math.abs(vy) > DISMISS_Y_VELOCITY)) {
    return "dismiss";
  }
  if (params.coversCount > 1) {
    if (tx < -SWIPE_X_DIST || vx < -SWIPE_X_VELOCITY) return "next";
    if (tx > SWIPE_X_DIST || vx > SWIPE_X_VELOCITY) return "prev";
  }
  return "settle";
}

/** Cible du tap-to-zoom : toggle entre échelle 1 et DOUBLE_TAP_SCALE. */
export function nextDoubleTapScale(current: number): number {
  "worklet";
  return current > ZOOMED_EPSILON ? 1 : DOUBLE_TAP_SCALE;
}

export function CoverLightbox({ covers, initialIndex = 0, open, onClose }: CoverLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotionEnabled();

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  // Zoom : scale courant + valeurs mémorisées entre deux gestes (le pinch
  // repart de savedScale, le pan zoomé repart de savedTranslate*).
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Dimensions du cadre image (mêmes valeurs que le style de l'Image) —
  // utilisées pour clamper le pan zoomé aux bords.
  const imageWidth = width * 0.9;
  const imageHeight = height * 0.8;

  useEffect(() => {
    if (open) {
      setIndex(initialIndex);
      translateX.value = 0;
      translateY.value = 0;
      scale.value = 1;
      savedScale.value = 1;
      savedTranslateX.value = 0;
      savedTranslateY.value = 0;
    }
  }, [
    open,
    initialIndex,
    translateX,
    translateY,
    scale,
    savedScale,
    savedTranslateX,
    savedTranslateY,
  ]);

  /** Retour à l'échelle 1 (appelé au changement de cover : un zoom ne doit
   *  pas « suivre » la cover suivante). */
  const resetZoom = useCallback(() => {
    savedScale.value = 1;
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
    if (reduceMotion) {
      scale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
    } else {
      scale.value = withSpring(1, SPRING);
      translateX.value = withSpring(0, SPRING);
      translateY.value = withSpring(0, SPRING);
    }
  }, [reduceMotion, scale, savedScale, savedTranslateX, savedTranslateY, translateX, translateY]);

  const next = useCallback(() => {
    if (covers.length === 0) return;
    tapLight();
    resetZoom();
    setIndex((i) => (i + 1) % covers.length);
  }, [covers.length, resetZoom]);

  const prev = useCallback(() => {
    if (covers.length === 0) return;
    tapLight();
    resetZoom();
    setIndex((i) => (i - 1 + covers.length) % covers.length);
  }, [covers.length, resetZoom]);

  // Pan gesture : à l'échelle 1 → swipe horizontal = change de cover, swipe
  // vertical dominant = dismiss (pattern Photos iOS). Zoomé → le drag
  // repositionne l'image (clampée aux bords au release).
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      "worklet";
      if (scale.value > ZOOMED_EPSILON) {
        translateX.value = savedTranslateX.value + e.translationX;
        translateY.value = savedTranslateY.value + e.translationY;
        return;
      }
      translateX.value = e.translationX;
      translateY.value = e.translationY;
    })
    .onEnd((e) => {
      "worklet";
      const intent = resolveLightboxPanIntent({
        scale: scale.value,
        translationX: e.translationX,
        translationY: e.translationY,
        velocityX: e.velocityX,
        velocityY: e.velocityY,
        coversCount: covers.length,
      });

      if (intent === "pan-zoom") {
        // Clamp aux bords de l'image zoomée, puis mémorise la position pour
        // le prochain pan.
        const maxX = (imageWidth * (scale.value - 1)) / 2;
        const maxY = (imageHeight * (scale.value - 1)) / 2;
        const clampedX = Math.min(maxX, Math.max(-maxX, translateX.value));
        const clampedY = Math.min(maxY, Math.max(-maxY, translateY.value));
        savedTranslateX.value = clampedX;
        savedTranslateY.value = clampedY;
        if (reduceMotion) {
          translateX.value = clampedX;
          translateY.value = clampedY;
        } else {
          translateX.value = withSpring(clampedX, SPRING);
          translateY.value = withSpring(clampedY, SPRING);
        }
        return;
      }

      if (intent === "dismiss") {
        runOnJS(onClose)();
        translateX.value = 0;
        translateY.value = 0;
        return;
      }

      if (intent === "next") {
        runOnJS(next)();
      } else if (intent === "prev") {
        runOnJS(prev)();
      }
      // settle (ou retour après swipe) : recentre l'image.
      if (reduceMotion) {
        translateX.value = 0;
        translateY.value = 0;
      } else {
        translateX.value = withSpring(0, SPRING);
        translateY.value = withSpring(0, SPRING);
      }
    });

  // Pinch-to-zoom : reprend depuis savedScale, clamp [1, MAX_SCALE] au
  // release (zoom < 1 → spring back à 1 et recentrage).
  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      "worklet";
      scale.value = savedScale.value * e.scale;
    })
    .onEnd(() => {
      "worklet";
      const target = Math.min(MAX_SCALE, Math.max(1, scale.value));
      if (target !== scale.value) {
        scale.value = reduceMotion ? target : withSpring(target, SPRING);
      }
      savedScale.value = target;
      if (target <= ZOOMED_EPSILON) {
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        if (reduceMotion) {
          translateX.value = 0;
          translateY.value = 0;
        } else {
          translateX.value = withSpring(0, SPRING);
          translateY.value = withSpring(0, SPRING);
        }
      }
    });

  // Tap-to-zoom : double-tap toggle 1 ↔ DOUBLE_TAP_SCALE. Un simple tap
  // continue de fermer via le Pressable backdrop (le double-tap échoue vite).
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      "worklet";
      const target = nextDoubleTapScale(scale.value);
      scale.value = reduceMotion ? target : withSpring(target, SPRING);
      savedScale.value = target;
      if (target === 1) {
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        if (reduceMotion) {
          translateX.value = 0;
          translateY.value = 0;
        } else {
          translateX.value = withSpring(0, SPRING);
          translateY.value = withSpring(0, SPRING);
        }
      }
    });

  // Composition : double-tap prioritaire sur le reste (Exclusive — un pan ne
  // démarre qu'une fois le double-tap échoué), pinch et pan simultanés
  // (zoomer en déplaçant, pattern recommandé par la doc gesture-handler).
  const gesture = Gesture.Exclusive(doubleTap, Gesture.Simultaneous(pinch, pan));

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  // Backdrop noir : opacity diminue avec le drag vertical (feedback dismiss).
  // Zoomé : le drag repositionne l'image, pas de feedback dismiss → opacité fixe.
  const backdropStyle = useAnimatedStyle(() => {
    if (scale.value > ZOOMED_EPSILON) return { opacity: 0.95 };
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
                  {COVER_TYPE_LABELS[cover.type] ?? cover.type} ({index + 1}/{covers.length})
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

              <GestureDetector gesture={gesture}>
                <Animated.View style={imageStyle}>
                  <Image
                    source={{ uri: cover.url }}
                    style={{ width: imageWidth, height: imageHeight }}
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
