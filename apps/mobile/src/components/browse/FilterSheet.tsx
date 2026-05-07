import { X } from "lucide-react-native";
import { useEffect } from "react";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useCompanies, useGenres, useTags } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { RADIUS } from "@/lib/theme";
import type { useBrowseFilters } from "@/lib/useBrowseFilters";
import { useColors, useShadow } from "@/lib/useThemeSync";
import { CheckboxListSection } from "./sections/CheckboxListSection";
import { PlatformCheckboxSection } from "./sections/PlatformCheckboxSection";
import { YearRangeSection } from "./sections/YearRangeSection";

type FiltersHook = ReturnType<typeof useBrowseFilters>;

interface FilterSheetProps {
  filters: FiltersHook;
  open: boolean;
  onClose: () => void;
}

/** Bottom-sheet plein écran 90% de hauteur. Modal RN natif (déjà utilisé par
 *  CoverLightbox), pas de lib externe.
 *
 *  À l'ouverture : resync pending = applied — le sheet repart d'un état
 *  cohérent avec ce qui est actuellement appliqué. */
export function FilterSheet({ filters, open, onClose }: FilterSheetProps) {
  const colors = useColors();
  const popoverShadow = useShadow("popover");
  const { height } = useWindowDimensions();

  const { data: genres } = useGenres();
  const { data: tags } = useTags();
  const { data: companies } = useCompanies();

  // biome-ignore lint/correctness/useExhaustiveDependencies: stable callback identity not guaranteed
  useEffect(() => {
    if (open) filters.syncPendingFromApplied();
  }, [open]);

  const handleApply = () => {
    filters.apply();
    onClose();
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable onPress={onClose} className="flex-1 bg-black/60" accessibilityLabel="Fermer">
        <Pressable
          onPress={(e) => e.stopPropagation()}
          // bottomsheet absolute positioning — pin to bottom + 90% height.
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: height * 0.9,
            backgroundColor: colors.bg,
            borderTopLeftRadius: RADIUS.modal,
            borderTopRightRadius: RADIUS.modal,
            ...popoverShadow,
          }}
        >
          {/* Header */}
          <View
            className="flex-row items-center justify-between px-4 py-3"
            style={{ borderBottomWidth: 1, borderBottomColor: colors.bgDivider }}
          >
            <Text className="font-semibold text-base text-text">Filtres</Text>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Fermer les filtres"
              className="rounded-full p-2"
              style={({ pressed }) => ({
                backgroundColor: pressed ? colors.bgChip : "transparent",
              })}
            >
              <X size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          {/* Sections (scrollable) */}
          <ScrollView className="flex-1 px-4">
            <CheckboxListSection
              title="Genre"
              items={genres}
              selectedIds={filters.pending.genreIds}
              onToggle={filters.togglePendingGenre}
              searchPlaceholder="Chercher un genre"
            />
            <PlatformCheckboxSection
              selectedIds={filters.pending.platformIds}
              onToggle={filters.togglePendingPlatform}
            />
            <CheckboxListSection
              title="Tag"
              items={tags}
              selectedIds={filters.pending.tagIds}
              onToggle={filters.togglePendingTag}
              searchPlaceholder="Chercher un tag"
            />
            <YearRangeSection
              yearMin={filters.pending.yearMin}
              yearMax={filters.pending.yearMax}
              onChange={filters.setPendingYearRange}
            />
            <CheckboxListSection
              title="Studio / Éditeur"
              items={companies}
              selectedIds={filters.pending.studioIds}
              onToggle={filters.togglePendingStudio}
              searchPlaceholder="Chercher un studio ou éditeur"
            />
            <View className="h-6" />
          </ScrollView>

          {/* Footer fixe */}
          <View
            className="flex-row items-center gap-2 p-3"
            style={{ borderTopWidth: 1, borderTopColor: colors.bgDivider }}
          >
            <Pressable
              onPress={filters.syncPendingFromApplied}
              disabled={!filters.hasPendingChanges}
              className="rounded-full px-4 py-2"
              style={{ opacity: filters.hasPendingChanges ? 1 : 0.4 }}
              accessibilityLabel="Réinitialiser les modifications"
            >
              <Text className="font-medium text-sm text-text-muted">Réinitialiser</Text>
            </Pressable>
            <View className="flex-1">
              <GradientButton
                label="Appliquer"
                onPress={handleApply}
                disabled={!filters.hasPendingChanges}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
