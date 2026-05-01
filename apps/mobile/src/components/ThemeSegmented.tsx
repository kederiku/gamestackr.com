import { Monitor, Moon, Sun } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";
import { type ThemeMode, usePreferencesStore } from "@/lib/preferences";
import { useEffectiveColorScheme } from "@/lib/useThemeSync";

interface Option {
  value: ThemeMode;
  label: string;
  icon: LucideIcon;
}

const OPTIONS: Option[] = [
  { value: "system", label: "Auto", icon: Monitor },
  { value: "light", label: "Clair", icon: Sun },
  { value: "dark", label: "Sombre", icon: Moon },
];

export function ThemeSegmented() {
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);
  const scheme = useEffectiveColorScheme();
  const isDark = scheme === "dark";

  return (
    <View
      accessibilityRole="radiogroup"
      className="flex-row rounded-xl bg-bg-chip p-1"
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = themeMode === opt.value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Thème ${opt.label}`}
            onPress={() => {
              tapLight();
              void setThemeMode(opt.value);
            }}
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-lg px-3 py-2 ${
              active ? (isDark ? "bg-bg-elevated" : "bg-bg") : "active:opacity-60"
            }`}
          >
            <Icon
              size={14}
              color={
                active
                  ? isDark
                    ? "#f5f5f5"
                    : "#18181b"
                  : isDark
                    ? "#a3a3a3"
                    : "#52525b"
              }
              strokeWidth={2}
            />
            <Text
              className={`font-medium text-sm ${active ? "text-text" : "text-text-muted"}`}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
