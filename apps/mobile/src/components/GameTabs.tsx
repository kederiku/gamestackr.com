import { useTabs } from "@gamestackr/api-client";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";

export type GameTabId = "playlists" | "about" | "versions";

const TABS = ["playlists", "about", "versions"] as const satisfies readonly GameTabId[];
const LABELS: Record<GameTabId, string> = {
  playlists: "Playlists",
  about: "À propos",
  versions: "Versions",
};

interface GameTabsProps {
  playlists: React.ReactNode;
  about: React.ReactNode;
  versions: React.ReactNode;
}

/** Onglets de la fiche détail jeu (mirror du composant web). On garde tous
 * les sous-arbres montés (display vs unmount) pour préserver l'état des
 * sections au switch. */
export function GameTabs({ playlists, about, versions }: GameTabsProps) {
  const { active, select, isActive } = useTabs<GameTabId>(TABS, "playlists");

  return (
    <View className="mt-7">
      <View
        accessibilityRole="tablist"
        className="flex-row gap-1 border-bg-divider/50 border-b px-4"
      >
        {TABS.map((id) => (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive(id) }}
            onPress={() => {
              tapLight();
              select(id);
            }}
            className="relative px-3 py-3"
          >
            <Text className={`font-medium text-sm ${isActive(id) ? "text-text" : "text-text-dim"}`}>
              {LABELS[id]}
            </Text>
            {isActive(id) ? (
              <View className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-accent-from" />
            ) : null}
          </Pressable>
        ))}
      </View>

      <View className="mt-4 px-4">
        <View style={{ display: active === "playlists" ? "flex" : "none" }}>{playlists}</View>
        <View style={{ display: active === "about" ? "flex" : "none" }}>{about}</View>
        <View style={{ display: active === "versions" ? "flex" : "none" }}>{versions}</View>
      </View>
    </View>
  );
}
