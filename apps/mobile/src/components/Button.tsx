import {
  ActivityIndicator,
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  Text,
} from "react-native";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  loading?: boolean;
  variant?: "primary" | "secondary";
}

export function Button({
  label,
  loading,
  variant = "primary",
  disabled,
  onPress,
  ...rest
}: ButtonProps) {
  const colors = useColors();
  const isDisabled = disabled || loading;
  const base = "h-12 items-center justify-center rounded-xl px-4 active:opacity-80";
  // Variant primary : bg-accent (token, theme-aware) → white label.
  // Variant secondary : border bg-divider (token), text-text (token).
  const styles =
    variant === "primary"
      ? `${base} bg-accent ${isDisabled ? "opacity-50" : ""}`
      : `${base} border border-bg-divider ${isDisabled ? "opacity-50" : ""}`;
  const labelClass =
    variant === "primary" ? "font-semibold text-white" : "font-semibold text-text";

  const handlePress = (e: GestureResponderEvent) => {
    tapLight();
    onPress?.(e);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: !!loading }}
      className={styles}
      disabled={isDisabled}
      onPress={handlePress}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={variant === "primary" ? "white" : colors.text} />
      ) : (
        <Text className={labelClass}>{label}</Text>
      )}
    </Pressable>
  );
}
