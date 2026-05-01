import {
  ActivityIndicator,
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  Text,
} from "react-native";
import { tapLight } from "@/lib/haptics";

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
  const isDisabled = disabled || loading;
  const base = "h-12 items-center justify-center rounded-xl px-4 active:opacity-80";
  const styles =
    variant === "primary"
      ? `${base} bg-blue-600 ${isDisabled ? "opacity-50" : ""}`
      : `${base} border border-gray-300 ${isDisabled ? "opacity-50" : ""}`;
  const labelClass =
    variant === "primary" ? "font-semibold text-white" : "font-semibold text-gray-900";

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
        <ActivityIndicator color={variant === "primary" ? "white" : "black"} />
      ) : (
        <Text className={labelClass}>{label}</Text>
      )}
    </Pressable>
  );
}
