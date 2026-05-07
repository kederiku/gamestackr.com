import { ChevronDown } from "lucide-react-native";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { ANIMATION_DURATIONS, RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

interface FilterSectionProps {
  title: string;
  selectedCount?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Section collapsible du FilterSheet, rendue en card arrondie sur le fond
 *  bg-elevated. RN n'a pas de <details> natif → state local + chevron animé
 *  via Reanimated (parité avec le shimmer Skeleton et HomeRow). */
export function FilterSection({
  title,
  selectedCount = 0,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const colors = useColors();

  // Animation chevron : 0 fermé / 1 ouvert. Mappé vers 0deg / 180deg.
  const progress = useSharedValue(defaultOpen ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, { duration: ANIMATION_DURATIONS.fast });
  }, [open, progress]);
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));

  return (
    <View
      style={{
        backgroundColor: colors.bgElevated,
        borderRadius: RADIUS.card,
        overflow: "hidden",
      }}
    >
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}, ${selectedCount} sélectionné${selectedCount > 1 ? "s" : ""}`}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 14,
          backgroundColor: pressed ? `${colors.bgChip}66` : "transparent",
        })}
      >
        <View className="flex-row items-center gap-2">
          <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{title}</Text>
          {selectedCount > 0 ? (
            <View
              style={{
                backgroundColor: colors.accentMuted,
                borderRadius: 999,
                minWidth: 20,
                paddingHorizontal: 8,
                paddingVertical: 2,
                alignItems: "center",
              }}
            >
              <Text className="font-semibold text-white text-xs">{selectedCount}</Text>
            </View>
          ) : null}
        </View>
        <Animated.View style={chevronStyle}>
          <ChevronDown size={18} color={colors.textMuted} />
        </Animated.View>
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 }}>{children}</View>
      ) : null}
    </View>
  );
}
