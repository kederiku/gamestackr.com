import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { tapLight } from "@/lib/haptics";

interface ScreenHeaderProps {
  title?: string;
  showBack?: boolean;
  transparent?: boolean;
}

export function ScreenHeader({ title, showBack = false, transparent = false }: ScreenHeaderProps) {
  const router = useRouter();

  return (
    <View
      className={`flex-row items-center px-4 py-3 ${transparent ? "" : "bg-bg"}`}
      style={
        transparent ? { position: "absolute", top: 0, left: 0, right: 0, zIndex: 10 } : undefined
      }
    >
      {showBack ? (
        <Pressable
          onPress={() => {
            tapLight();
            router.back();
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
