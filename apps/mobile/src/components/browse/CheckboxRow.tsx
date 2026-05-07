import { LinearGradient } from "expo-linear-gradient";
import { Check } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

interface CheckboxRowProps {
  name: string;
  checked: boolean;
  onToggle: () => void;
}

/** Ligne de filtre avec checkbox custom (gradient brand quand cochée).
 *  Partagé entre `CheckboxListSection` et `PlatformCheckboxSection` — les
 *  deux avaient un composant interne quasi-identique.
 *
 *  État coché : la ligne entière prend un fond accent-muted subtil pour
 *  confirmation visuelle immédiate, en plus du carré de checkbox passé au
 *  gradient. Le pressed-state s'applique additivement par-dessus. */
export function CheckboxRow({ name, checked, onToggle }: CheckboxRowProps) {
  const colors = useColors();
  // Fond fixe quand coché : accent-muted à 15% d'opacité (26 hex). Suffisamment
  // discret pour ne pas dominer mais immédiatement perceptible vs row inactif.
  const checkedBg = `${colors.accentMuted}26`;
  const pressedBg = `${colors.bgChip}99`;

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={name}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 8,
        backgroundColor: pressed ? pressedBg : checked ? checkedBg : "transparent",
      })}
    >
      {checked ? (
        <LinearGradient
          colors={[...GRADIENT_COLORS]}
          start={GRADIENT_START}
          end={GRADIENT_END}
          style={{
            width: 18,
            height: 18,
            borderRadius: 4,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={12} color="#ffffff" strokeWidth={3} />
        </LinearGradient>
      ) : (
        <View
          style={{
            width: 18,
            height: 18,
            borderRadius: 4,
            borderWidth: 1.5,
            borderColor: `${colors.textMuted}99`,
            backgroundColor: "transparent",
          }}
        />
      )}
      <Text
        className={`flex-1 text-sm text-text ${checked ? "font-medium" : ""}`}
        numberOfLines={1}
      >
        {name}
      </Text>
    </Pressable>
  );
}
