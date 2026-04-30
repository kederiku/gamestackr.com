import { Redirect, Stack } from "expo-router";
import { useAuthStore } from "@/auth/store";

export default function AppLayout() {
  const status = useAuthStore((s) => s.status);

  if (status === "loading") return null;
  if (status === "unauthenticated") return <Redirect href="/login" />;

  return <Stack screenOptions={{ headerShown: false }} />;
}
