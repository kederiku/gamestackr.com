import { ChevronDown } from "lucide-react-native";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";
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
 *  via Reanimated (parité avec le shimmer Skeleton et HomeRow).
 *
 *  Note structure : on enveloppe le contenu du Pressable dans une View
 *  explicite pour garantir le flex-direction row. Le `style` function form
 *  du Pressable a montré des comportements inconstants entre Android et
 *  iOS quand on y met du flex layout — passer par une View interne est le
 *  pattern le plus robuste. */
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
        onPress={() => {
          tapLight();
          setOpen((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}, ${selectedCount} sélectionné${selectedCount > 1 ? "s" : ""}`}
        android_ripple={{ color: `${colors.bgChip}66` }}
      >
        {({ pressed }) => (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 16,
              paddingVertical: 14,
              backgroundColor: pressed ? `${colors.bgChip}66` : "transparent",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                flex: 1,
                minWidth: 0,
              }}
            >
              <Text
                style={{ fontSize: 15, fontWeight: "600", color: colors.text }}
                numberOfLines={1}
              >
                {title}
              </Text>
              {selectedCount > 0 ? (
                <View
                  style={{
                    backgroundColor: colors.accentMuted,
                    borderRadius: 999,
                    minWidth: 20,
                    height: 20,
                    paddingHorizontal: 6,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>
                    {selectedCount}
                  </Text>
                </View>
              ) : null}
            </View>
            <Animated.View style={chevronStyle}>
              <ChevronDown size={18} color={colors.textMuted} />
            </Animated.View>
          </View>
        )}
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 }}>{children}</View>
      ) : null}
    </View>
  );
}
