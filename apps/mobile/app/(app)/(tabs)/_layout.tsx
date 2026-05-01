import { Tabs } from "expo-router";
import { Compass, Home, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const colors = useColors();

  return (
    <Tabs
      screenListeners={{
        tabPress: () => tapLight(),
      }}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.bgElevated,
          borderTopColor: colors.bgChip,
          height: 64 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "500",
        },
        tabBarActiveTintColor: colors.accentTo,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Accueil",
          tabBarIcon: ({ color, size }) => <Home size={size - 2} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="browse"
        options={{
          title: "Explorer",
          tabBarIcon: ({ color, size }) => (
            <Compass size={size - 2} color={color} strokeWidth={2} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: ({ color, size }) => <User size={size - 2} color={color} strokeWidth={2} />,
        }}
      />
    </Tabs>
  );
}
