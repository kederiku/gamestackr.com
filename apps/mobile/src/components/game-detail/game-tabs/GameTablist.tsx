import { useMemo } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { TAB_GAP, TABLIST_PADDING_X } from "./constants";
import type { GameTabId, GameTabsState } from "./useGameTabsState";

const LABELS: Record<GameTabId, string> = {
  games: "Jeux inclus",
  playlists: "Playlists",
  // id "details" (aligné web) mais libellé historique "À propos" conservé.
  details: "À propos",
  versions: "Versions",
};

interface GameTablistProps {
  state: GameTabsState;
}

/** Tablist seul (sans les panels). Doit être un ENFANT DIRECT de la ScrollView
 *  parent pour bénéficier de `stickyHeaderIndices` (sticky natif → sync parfait
 *  avec le scroll, zéro vibration).
 *
 *  bg-bg : en mode sticky, les panels scrollent en-dessous ; sans background,
 *  on verrait le contenu à travers. */
export function GameTablist({ state }: GameTablistProps) {
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();
  const { tabs, isActive, select, translateX } = state;

  const tabWidth = useMemo(
    () => (screenWidth - TABLIST_PADDING_X * 2 - TAB_GAP * (tabs.length - 1)) / tabs.length,
    [screenWidth, tabs.length],
  );

  // Position fractionnaire entre les onglets (0..nTabs-1). L'underline glisse
  // en continu pendant le swipe (tabWidth constant pour screenWidth + tabs).
  // Même `translateX` que les panels → underline et slide synchros.
  const indicatorStyle = useAnimatedStyle(() => {
    const fractional = -translateX.value / screenWidth;
    const x = TABLIST_PADDING_X + fractional * (tabWidth + TAB_GAP);
    return { transform: [{ translateX: x }], width: tabWidth };
  });

  return (
    <View
      accessibilityRole="tablist"
      style={{ backgroundColor: colors.bg }}
      className="flex-row gap-1 border-bg-divider/50 border-b px-4"
    >
      {tabs.map((id) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: isActive(id) }}
          onPress={() => {
            tapLight();
            select(id);
          }}
          className="flex-1 items-center px-3 py-3"
        >
          <Text className={`font-medium text-sm ${isActive(id) ? "text-text" : "text-text-dim"}`}>
            {LABELS[id]}
          </Text>
        </Pressable>
      ))}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            bottom: 0,
            left: 0,
            height: 2,
            borderRadius: 1,
            backgroundColor: colors.accentFrom,
          },
          indicatorStyle,
        ]}
      />
    </View>
  );
}
