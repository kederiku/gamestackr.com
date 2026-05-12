import NetInfo from "@react-native-community/netinfo";
import { WifiOff } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ANIMATION_DURATIONS } from "@/lib/theme";

/**
 * Banner discret qui apparaît quand l'app est offline.
 *
 * Affiché en overlay sous la status bar, au-dessus du contenu de l'écran.
 * On utilise NetInfo direct (et pas onlineManager de TanStack Query) car ce
 * dernier ne re-render pas un composant React ; il sert juste à driver
 * les retries des queries.
 */
export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      const reachable = state.isInternetReachable ?? state.isConnected ?? true;
      setOffline(!reachable);
    });
  }, []);

  if (!offline) return null;

  return (
    <Animated.View
      pointerEvents="none"
      entering={FadeInDown.duration(ANIMATION_DURATIONS.fast)}
      exiting={FadeOutUp.duration(ANIMATION_DURATIONS.fast)}
      accessibilityLiveRegion="polite"
      accessibilityLabel="Hors ligne — données en cache"
      style={{
        position: "absolute",
        top: insets.top,
        left: 0,
        right: 0,
        zIndex: 50,
        alignItems: "center",
        paddingTop: 8,
      }}
    >
      <View className="flex-row items-center gap-2 rounded-full bg-bg-elevated px-4 py-2 shadow-lg">
        <WifiOff size={14} color="#a3a3a3" strokeWidth={2.5} />
        <Text className="font-medium text-sm text-text">Hors ligne</Text>
      </View>
    </Animated.View>
  );
}
