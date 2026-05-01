import { LinearGradient } from "expo-linear-gradient";
import { LogOut, Mail, Shield } from "lucide-react-native";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMe } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { useToast } from "@/components/Toast";
import { tapMedium } from "@/lib/haptics";
import { COLORS, GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";

export default function ProfileScreen() {
  const logout = useAuthStore((s) => s.logout);
  const toast = useToast();
  const { data: user, isLoading } = useMe();

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <View className="flex-1 px-4 pt-4">
        <Text className="font-bold text-2xl text-text">Profil</Text>

        {isLoading ? (
          <View className="mt-12 items-center">
            <ActivityIndicator color={COLORS.accentTo} />
          </View>
        ) : user ? (
          <Animated.View entering={FadeIn.duration(400)} className="mt-8 items-center">
            {/* Avatar with gradient ring */}
            <LinearGradient
              colors={[...GRADIENT_COLORS]}
              start={GRADIENT_START}
              end={GRADIENT_END}
              style={{
                width: 96,
                height: 96,
                borderRadius: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View className="h-[88px] w-[88px] items-center justify-center rounded-full bg-bg-elevated">
                <Text className="font-bold text-4xl text-text">
                  {user.username.slice(0, 1).toUpperCase()}
                </Text>
              </View>
            </LinearGradient>

            <Text className="mt-4 font-bold text-2xl text-text">{user.username}</Text>
            {user.email ? (
              <View className="mt-1 flex-row items-center gap-1.5">
                <Mail size={12} color={COLORS.textMuted} strokeWidth={2} />
                <Text className="text-sm text-text-muted">{user.email}</Text>
              </View>
            ) : null}
            {user.is_staff ? (
              <View className="mt-3 flex-row items-center gap-1.5 rounded-full bg-accent-muted/30 px-3 py-1">
                <Shield size={12} color={COLORS.accentTo} strokeWidth={2.5} />
                <Text className="font-semibold text-accent text-xs uppercase tracking-wider">
                  Admin
                </Text>
              </View>
            ) : null}
          </Animated.View>
        ) : null}

        <View className="mt-auto pb-6">
          <Pressable
            testID="logout-button"
            onPress={() => {
              tapMedium();
              logout();
              toast.show("Déconnecté", "success");
            }}
            className="flex-row items-center justify-center gap-2 rounded-xl border border-bg-chip bg-bg-elevated py-3 active:opacity-70"
          >
            <LogOut size={18} color={COLORS.text} strokeWidth={2} />
            <Text className="font-semibold text-base text-text">Se déconnecter</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
