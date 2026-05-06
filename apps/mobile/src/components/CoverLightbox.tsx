import { Image } from "expo-image";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, Text, useWindowDimensions, View } from "react-native";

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

export function CoverLightbox({ covers, initialIndex = 0, open, onClose }: CoverLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (open) setIndex(initialIndex);
  }, [open, initialIndex]);

  const next = useCallback(() => {
    if (covers.length === 0) return;
    setIndex((i) => (i + 1) % covers.length);
  }, [covers.length]);

  const prev = useCallback(() => {
    if (covers.length === 0) return;
    setIndex((i) => (i - 1 + covers.length) % covers.length);
  }, [covers.length]);

  const cover = covers[index];

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable onPress={onClose} className="flex-1 bg-black/95">
        {cover ? (
          <View className="flex-1 items-center justify-center">
            {/* Close */}
            <Pressable
              onPress={onClose}
              className="absolute top-12 right-4 z-10 size-10 items-center justify-center rounded-full bg-white/10"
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

            {/* Prev / Next */}
            {covers.length > 1 ? (
              <>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    prev();
                  }}
                  className="absolute left-4 z-10 size-12 items-center justify-center rounded-full bg-white/10"
                  accessibilityLabel="Cover précédente"
                >
                  <ChevronLeft size={28} color="white" strokeWidth={2.5} />
                </Pressable>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    next();
                  }}
                  className="absolute right-4 z-10 size-12 items-center justify-center rounded-full bg-white/10"
                  accessibilityLabel="Cover suivante"
                >
                  <ChevronRight size={28} color="white" strokeWidth={2.5} />
                </Pressable>
              </>
            ) : null}

            <Image
              source={{ uri: cover.url }}
              style={{ width: width * 0.9, height: height * 0.8 }}
              contentFit="contain"
              transition={150}
            />
          </View>
        ) : null}
      </Pressable>
    </Modal>
  );
}
