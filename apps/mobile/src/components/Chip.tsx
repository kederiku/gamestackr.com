import { LinearGradient } from "expo-linear-gradient";
import { type GestureResponderEvent, Pressable, type PressableProps, Text } from "react-native";
import { tapLight } from "@/lib/haptics";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START, RADIUS } from "@/lib/theme";

interface ChipProps extends Omit<PressableProps, "children"> {
  label: string;
  active?: boolean;
}

export function Chip({ label, active = false, disabled, onPress, ...rest }: ChipProps) {
  const handlePress = (e: GestureResponderEvent) => {
    tapLight();
    onPress?.(e);
  };

  // En mode actif, on utilise le gradient brand (parité avec web qui passe sur
  // bg-gradient-to-r from-accent-from to-accent-to). Sur RN, le gradient
  // requiert expo-linear-gradient — on enveloppe Pressable plutôt que
  // backgroundColor solide.
  if (active) {
    return (
      <LinearGradient
        colors={[...GRADIENT_COLORS]}
        start={GRADIENT_START}
        end={GRADIENT_END}
        style={{ borderRadius: RADIUS.pill }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: !!disabled, selected: true }}
          disabled={disabled}
          onPress={handlePress}
          className={`rounded-full px-3 py-1.5 ${disabled ? "opacity-50" : "active:opacity-70"}`}
          {...rest}
        >
          <Text className="font-medium text-sm text-white" numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      </LinearGradient>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: false }}
      disabled={disabled}
      onPress={handlePress}
      className={`rounded-full bg-bg-chip px-3 py-1.5 ${
        disabled ? "opacity-50" : "active:opacity-70"
      }`}
      {...rest}
    >
      <Text className="font-medium text-sm text-text" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}
