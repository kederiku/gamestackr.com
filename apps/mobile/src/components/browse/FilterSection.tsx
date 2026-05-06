import { ChevronDown } from "lucide-react-native";
import type { ReactNode } from "react";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";

interface FilterSectionProps {
  title: string;
  selectedCount?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Section collapsible du FilterSheet. Pattern uniforme : un header tappable
 *  + chevron rotaté quand ouvert. RN n'a pas de <details> natif, on gère
 *  l'ouvert/fermé en local state. */
export function FilterSection({
  title,
  selectedCount = 0,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const colors = useColors();

  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.bgDivider }}>
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}, ${selectedCount} sélectionné${selectedCount > 1 ? "s" : ""}`}
        className="flex-row items-center justify-between py-3"
      >
        <View className="flex-row items-center gap-2">
          <Text className="font-medium text-base text-text">{title}</Text>
          {selectedCount > 0 ? (
            <View
              className="rounded-full px-2 py-0.5"
              style={{ backgroundColor: `${colors.accentMuted}66` }}
            >
              <Text className="font-semibold text-accent-to text-xs">{selectedCount}</Text>
            </View>
          ) : null}
        </View>
        <ChevronDown
          size={18}
          color={colors.textMuted}
          style={{
            transform: [{ rotate: open ? "180deg" : "0deg" }],
            // Pas d'animation de la rotation ici — Reanimated serait overkill
            // pour un toggle simple. Transition CSS-style non supportée RN.
          }}
        />
      </Pressable>
      {open ? <View style={{ paddingBottom: 12 }}>{children}</View> : null}
    </View>
  );
}
