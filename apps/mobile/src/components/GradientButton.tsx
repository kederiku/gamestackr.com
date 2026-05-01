import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  Text,
} from "react-native";
import { tapMedium } from "@/lib/haptics";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";

interface GradientButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  loading?: boolean;
}

export function GradientButton({
  label,
  loading,
  disabled,
  onPress,
  ...rest
}: GradientButtonProps) {
  const isDisabled = disabled || loading;

  const handlePress = (e: GestureResponderEvent) => {
    tapMedium();
    onPress?.(e);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={handlePress}
      className={`overflow-hidden rounded-xl ${isDisabled ? "opacity-50" : "active:opacity-80"}`}
      {...rest}
    >
      <LinearGradient
        colors={[...GRADIENT_COLORS]}
        start={GRADIENT_START}
        end={GRADIENT_END}
        style={{
          height: 48,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 16,
        }}
      >
        {loading ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text className="font-semibold text-base text-white">{label}</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}
