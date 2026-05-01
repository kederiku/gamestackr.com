import { type GestureResponderEvent, Pressable, type PressableProps, Text } from "react-native";
import { tapLight } from "@/lib/haptics";

interface ChipProps extends Omit<PressableProps, "children"> {
  label: string;
  active?: boolean;
}

export function Chip({ label, active = false, disabled, onPress, ...rest }: ChipProps) {
  const handlePress = (e: GestureResponderEvent) => {
    tapLight();
    onPress?.(e);
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: active }}
      disabled={disabled}
      onPress={handlePress}
      className={`rounded-full px-3 py-1.5 ${active ? "bg-accent" : "bg-bg-chip"} ${
        disabled ? "opacity-50" : "active:opacity-70"
      }`}
      {...rest}
    >
      <Text
        className={`font-medium text-sm ${active ? "text-white" : "text-text"}`}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}
