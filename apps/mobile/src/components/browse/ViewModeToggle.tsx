import { LayoutGrid, List } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { RADIUS } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
import type { BrowseViewMode } from "@/prefs/store";

interface ViewModeToggleProps {
  mode: BrowseViewMode;
  onChange: (mode: BrowseViewMode) => void;
}

const MODES = [
  { value: "grid", Icon: LayoutGrid, label: "Affichage en grille" },
  { value: "list", Icon: List, label: "Affichage en liste" },
] as const;

/**
 * Toggle grille/liste du Browse — segmented control compact à 2 icônes.
 * Miroir mobile de `apps/web/src/components/browse/ViewModeToggle.tsx`
 * (sans le slide framer-motion : bascule instantanée du fond actif).
 *
 * Le mode est persisté par le caller via `useDisplayPrefsStore` (préférence
 * UI personnelle, pas un filtre deep-linkable). `accessibilityState.selected`
 * porte l'état pour VoiceOver/TalkBack (équivalent du `aria-pressed` web).
 */
export function ViewModeToggle({ mode, onChange }: ViewModeToggleProps) {
  const colors = useColors();

  return (
    <View
      accessibilityLabel="Mode d'affichage des résultats"
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.bgChip,
        borderRadius: RADIUS.pill,
        padding: 2,
      }}
    >
      {MODES.map(({ value, Icon, label }) => {
        const active = mode === value;
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            hitSlop={6}
            onPress={() => {
              if (active) return;
              tapLight();
              onChange(value);
            }}
            style={{
              width: 30,
              height: 30,
              borderRadius: RADIUS.pill,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? colors.bgElevated : "transparent",
            }}
          >
            <Icon size={14} color={active ? colors.text : colors.textMuted} strokeWidth={2} />
          </Pressable>
        );
      })}
    </View>
  );
}
