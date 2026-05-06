import { useGroupedReleasesByPlatform } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useCountries } from "@/api/queries";
import { useColors } from "@/lib/useThemeSync";
import { CoverLightbox, type LightboxCover } from "./CoverLightbox";
import { ReleaseCard } from "./ReleaseCard";

type GameRelease = components["schemas"]["GameReleaseNested"];

interface ReleasesSheetProps {
  open: boolean;
  onClose: () => void;
  gameName: string;
  releases: GameRelease[];
}

/** Bottom sheet mobile (slide depuis le bas) listant les releases groupées par
 * plateforme. Chaque card est expandable pour voir les autres covers + barcode.
 * Click cover → lightbox plein écran.
 *
 * Implémentation via Modal natif RN avec animationType="slide" — pas besoin
 * de @gorhom/bottom-sheet pour ce use case. Les gestes natifs sont suffisants
 * (swipe-down sur l'overlay du Modal pour fermer sur iOS).
 */
export function ReleasesSheet({ open, onClose, gameName, releases }: ReleasesSheetProps) {
  const { data: allCountries } = useCountries();
  const { height } = useWindowDimensions();
  const colors = useColors();
  const countriesByCode = useMemo(
    () => new Map((allCountries ?? []).map((c) => [c.code, c])),
    [allCountries],
  );

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxCovers, setLightboxCovers] = useState<LightboxCover[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const groupedByPlatform = useGroupedReleasesByPlatform(releases);

  const handleOpenLightbox = (covers: LightboxCover[], initialIndex: number) => {
    setLightboxCovers(covers);
    setLightboxIndex(initialIndex);
    setLightboxOpen(true);
  };

  return (
    <>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={onClose}
        statusBarTranslucent
      >
        <Pressable className="flex-1 justify-end bg-black/60" onPress={onClose}>
          <Pressable
            // empêche la fermeture quand on touche le sheet lui-même
            onPress={(e) => e.stopPropagation()}
            style={{
              maxHeight: height * 0.9,
              backgroundColor: colors.bg,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }}
          >
            {/* Drag handle */}
            <View className="items-center pt-3 pb-1">
              <View
                style={{
                  width: 40,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: colors.bgElevated,
                }}
              />
            </View>

            {/* Header */}
            <View className="flex-row items-start justify-between gap-3 px-5 pt-3 pb-3">
              <View className="flex-1">
                <Text className="font-bold text-text text-xl">Versions</Text>
                <Text className="mt-0.5 text-sm text-text-muted" numberOfLines={1}>
                  {gameName}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                className="size-9 items-center justify-center rounded-full bg-bg-elevated"
                accessibilityLabel="Fermer"
              >
                <X size={18} color={colors.textMuted} strokeWidth={2.5} />
              </Pressable>
            </View>

            {/* Body : liste scrollable */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
            >
              {groupedByPlatform.length === 0 ? (
                <Text className="py-12 text-center text-sm text-text-muted">
                  Aucune version disponible pour ce jeu.
                </Text>
              ) : (
                <View className="gap-5">
                  {groupedByPlatform.map((group) => (
                    <View key={group.platform.id}>
                      <View className="mb-2 flex-row items-baseline justify-between">
                        <Text className="font-semibold text-text">{group.platform.name}</Text>
                        <Text className="text-text-dim text-xs">
                          {group.items.length} version{group.items.length > 1 ? "s" : ""}
                        </Text>
                      </View>
                      <View className="gap-2">
                        {group.items.map((release, idx) => (
                          <ReleaseCard
                            // Key composite défensive : `release.id` suffit en
                            // théorie (les ids sont uniques en DB) mais on
                            // ajoute idx en fallback au cas où le cache TanStack
                            // contiendrait des données sans id (anciens schemas).
                            key={`${release.id ?? `idx-${idx}`}-${release.edition || "std"}`}
                            release={release}
                            gameName={gameName}
                            countriesByCode={countriesByCode}
                            onOpenLightbox={handleOpenLightbox}
                          />
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <CoverLightbox
        open={lightboxOpen}
        covers={lightboxCovers}
        initialIndex={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );
}
