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
        // lazy: Browse et Profile ne chargent leur tree qu'à la 1ʳᵉ
        // activation — pas de fetch React Query parallèles au boot.
        // freezeOnBlur: suspend les renders des écrans hors focus (React
        // Navigation 7) — réduit CPU pour l'écran actif.
        lazy: true,
        freezeOnBlur: true,
        // Transition glissée entre tabs — pendant de "slide_from_right" du
        // Stack (app)/_layout : quand on tap une tab à droite de l'actuelle,
        // la nouvelle slide depuis la droite. Switch instantané par défaut
        // sinon, ce qui sent le "brut". React Navigation 7 ne supporte que
        // 'none' | 'fade' | 'shift' pour les bottom-tabs.
        animation: "shift",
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
