import { X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useCompanies, useGenres, useTags } from "@/api/queries";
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
 *  Mode 100% live : chaque toggle s'applique immédiatement (pas de bouton
 *  "Appliquer" / "Réinitialiser"). Le sheet sert juste à dévoiler les
 *  options ; la fermeture (close, swipe, backdrop) ne change rien à l'état. */
export function FilterSheet({ filters, open, onClose }: FilterSheetProps) {
  const colors = useColors();
  const popoverShadow = useShadow("popover");
  const { height } = useWindowDimensions();

  const { data: genres } = useGenres();
  const { data: tags } = useTags();
  const { data: companies } = useCompanies();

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
              selectedIds={filters.applied.genreIds}
              onToggle={filters.toggleGenre}
              searchPlaceholder="Chercher un genre"
            />
            <PlatformCheckboxSection
              selectedIds={filters.applied.platformIds}
              onToggle={filters.togglePlatform}
            />
            <CheckboxListSection
              title="Tag"
              items={tags}
              selectedIds={filters.applied.tagIds}
              onToggle={filters.toggleTag}
              searchPlaceholder="Chercher un tag"
            />
            <YearRangeSection
              yearMin={filters.applied.yearMin}
              yearMax={filters.applied.yearMax}
              onChange={filters.setYearRange}
            />
            <CheckboxListSection
              title="Studio / Éditeur"
              items={companies}
              selectedIds={filters.applied.studioIds}
              onToggle={filters.toggleStudio}
              searchPlaceholder="Chercher un studio ou éditeur"
            />
            <View className="h-6" />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
