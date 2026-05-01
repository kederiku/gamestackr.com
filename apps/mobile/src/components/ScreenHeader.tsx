import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tapLight } from "@/lib/haptics";

interface ScreenHeaderProps {
  title?: string;
  showBack?: boolean;
  transparent?: boolean;
}

export function ScreenHeader({ title, showBack = false, transparent = false }: ScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      className={`flex-row items-center px-4 ${transparent ? "" : "bg-bg"}`}
      style={
        transparent
          ? {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 10,
              paddingTop: insets.top + 12,
              paddingBottom: 12,
            }
          : { paddingTop: insets.top + 12, paddingBottom: 12 }
      }
    >
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => {
            tapLight();
            // Si l'écran est entré directement (deep link, restauration
            // d'état nav, /login en root…), router.back() throw
            // « GO_BACK was not handled ». On retombe sur la home.
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(app)/(tabs)");
            }
          }}
          className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-black/50 active:opacity-70"
        >
          <ChevronLeft size={22} color="white" strokeWidth={2.5} />
        </Pressable>
      ) : null}
      {title ? (
        <Text numberOfLines={1} className="flex-1 font-bold text-text text-xl">
          {title}
        </Text>
      ) : null}
    </View>
  );
}
