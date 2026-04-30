import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuthStore } from "@/auth/store";

export default function Index() {
  const status = useAuthStore((s) => s.status);

  if (status === "loading") {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#a855f7" />
      </View>
    );
  }

  return status === "authenticated" ? (
    <Redirect href="/(app)/(tabs)" />
  ) : (
    <Redirect href="/login" />
  );
}
