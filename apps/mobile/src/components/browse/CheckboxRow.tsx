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

const CHECKBOX_SIZE = 18;

/** Ligne de filtre avec checkbox custom (gradient brand quand cochée).
 *  Partagé entre `CheckboxListSection` et `PlatformCheckboxSection` — les
 *  deux avaient un composant interne quasi-identique.
 *
 *  Structure : `Pressable` → `View` (flex-row) → checkbox + label. La View
 *  interne enforce le flex layout — le `style` function form du Pressable
 *  est inconsistant pour le flex-direction selon les versions RN.
 *
 *  État coché : la ligne entière prend un fond accent-muted subtil pour
 *  confirmation visuelle immédiate, en plus du carré de checkbox passé au
 *  gradient. */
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
      android_ripple={{ color: pressedBg }}
    >
      {({ pressed }) => (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: 8,
            backgroundColor: pressed ? pressedBg : checked ? checkedBg : "transparent",
          }}
        >
          {checked ? (
            <LinearGradient
              colors={[...GRADIENT_COLORS]}
              start={GRADIENT_START}
              end={GRADIENT_END}
              style={{
                width: CHECKBOX_SIZE,
                height: CHECKBOX_SIZE,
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
                width: CHECKBOX_SIZE,
                height: CHECKBOX_SIZE,
                borderRadius: 4,
                borderWidth: 1.5,
                borderColor: `${colors.textMuted}99`,
                backgroundColor: "transparent",
              }}
            />
          )}
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: 14,
              color: colors.text,
              fontWeight: checked ? "500" : "400",
              // lineHeight aligné sur la hauteur du checkbox pour un centrage
              // optique propre (sans ça, RN met un lineHeight ~20 qui décale
              // le baseline du texte vers le bas par rapport à la box).
              lineHeight: CHECKBOX_SIZE,
            }}
          >
            {name}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
