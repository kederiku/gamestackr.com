import Constants from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { AlertTriangle, ChevronRight, LogOut, Mail, Shield, UserRound } from "lucide-react-native";
import { Alert, Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMe } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { Button } from "@/components/Button";
import { ThemeSegmented } from "@/components/ThemeSegmented";
import { useToast } from "@/components/Toast";
import { tapMedium } from "@/lib/haptics";
import { usePreferencesStore } from "@/lib/preferences";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";

const APP_VERSION = Constants.expoConfig?.version ?? "—";
const PRIVACY_URL = "https://gamestackr.com/privacy";

export default function ProfileScreen() {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const logout = useAuthStore((s) => s.logout);
  const toast = useToast();
  const { data: user, isLoading, isError, refetch } = useMe();
  const hapticsEnabled = usePreferencesStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = usePreferencesStore((s) => s.setHapticsEnabled);
  const colors = useColors();

  const isAnonymous = status === "unauthenticated";

  const handleLogin = () => {
    router.push({ pathname: "/login", params: { next: "/(app)/(tabs)/profile" } });
  };

  const handleLogout = () => {
    tapMedium();
    Alert.alert("Se déconnecter", "Voulez-vous vraiment vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Se déconnecter",
        style: "destructive",
        onPress: () => {
          void logout();
          toast.show("Déconnecté", "success");
        },
      },
    ]);
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="px-4 pt-4">
          <Text className="font-bold text-2xl text-text">Profil</Text>

          {/* Section compte */}
          {isAnonymous ? (
            <Animated.View
              entering={FadeIn.duration(300)}
              className="mt-8 items-center rounded-2xl border border-bg-divider bg-bg-elevated px-6 py-8"
            >
              <View className="mb-3 size-14 items-center justify-center rounded-full bg-bg-chip">
                <UserRound size={28} color={colors.textMuted} strokeWidth={1.8} />
              </View>
              <Text className="font-bold text-lg text-text">Vous n'êtes pas connecté</Text>
              <Text className="mt-1 text-center text-sm text-text-muted">
                Connectez-vous pour retrouver votre profil et vos préférences.
              </Text>
              <View className="mt-5 w-full">
                <Button label="Se connecter" onPress={handleLogin} />
              </View>
            </Animated.View>
          ) : isLoading ? null : isError && !user ? (
            <Animated.View
              entering={FadeIn.duration(300)}
              className="mt-8 items-center rounded-2xl border border-bg-divider bg-bg-elevated px-6 py-8"
            >
              <View className="mb-3 size-14 items-center justify-center rounded-full bg-bg-chip">
                <AlertTriangle size={28} color={colors.textMuted} strokeWidth={1.8} />
              </View>
              <Text className="font-bold text-lg text-text">Impossible de charger le profil</Text>
              <Text className="mt-1 text-center text-sm text-text-muted">
                Vérifiez votre connexion et réessayez.
              </Text>
              <View className="mt-5 w-full">
                <Button label="Réessayer" onPress={() => void refetch()} />
              </View>
            </Animated.View>
          ) : user ? (
            <Animated.View entering={FadeIn.duration(400)} className="mt-8 items-center">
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
                  <Mail size={12} color={colors.textMuted} strokeWidth={2} />
                  <Text className="text-sm text-text-muted">{user.email}</Text>
                </View>
              ) : null}
              {user.is_staff ? (
                <View className="mt-3 flex-row items-center gap-1.5 rounded-full bg-accent-muted/30 px-3 py-1">
                  <Shield size={12} color={colors.accentTo} strokeWidth={2.5} />
                  <Text className="font-semibold text-accent text-xs uppercase tracking-wider">
                    Admin
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          ) : null}

          {/* Section paramètres */}
          <View className="mt-10">
            <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
              Paramètres
            </Text>
            <View className="overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated">
              <View className="flex-row items-center justify-between px-4 py-3.5">
                <View className="flex-1 pr-3">
                  <Text className="font-medium text-base text-text">Retours haptiques</Text>
                  <Text className="mt-0.5 text-text-muted text-xs">Vibrations légères au tap.</Text>
                </View>
                <Switch
                  value={hapticsEnabled}
                  onValueChange={(v) => void setHapticsEnabled(v)}
                  trackColor={{ false: colors.bgChip, true: colors.accentTo }}
                  thumbColor="#f5f5f5"
                />
              </View>
              <View className="border-bg-divider border-t px-4 py-3.5">
                <Text className="mb-2 font-medium text-base text-text">Thème</Text>
                <ThemeSegmented />
                <Text className="mt-2 text-text-muted text-xs">
                  Auto suit le réglage de votre téléphone.
                </Text>
              </View>
            </View>
          </View>

          {/* Section à propos */}
          <View className="mt-8">
            <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
              À propos
            </Text>
            <View className="overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated">
              <View className="flex-row items-center justify-between border-bg-divider border-b px-4 py-3.5">
                <Text className="font-medium text-base text-text">Version</Text>
                <Text className="text-sm text-text-muted">{APP_VERSION}</Text>
              </View>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Politique de confidentialité"
                onPress={() => void Linking.openURL(PRIVACY_URL)}
                className="flex-row items-center justify-between px-4 py-3.5 active:bg-bg-chip"
              >
                <Text className="font-medium text-base text-text">
                  Politique de confidentialité
                </Text>
                <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
              </Pressable>
            </View>
          </View>

          {/* Logout (uniquement si connecté) */}
          {!isAnonymous && user ? (
            <View className="mt-8">
              <Pressable
                testID="logout-button"
                accessibilityRole="button"
                accessibilityLabel="Se déconnecter"
                onPress={handleLogout}
                className="flex-row items-center justify-center gap-2 rounded-xl border border-bg-chip bg-bg-elevated py-3 active:opacity-70"
              >
                <LogOut size={18} color={colors.text} strokeWidth={2} />
                <Text className="font-semibold text-base text-text">Se déconnecter</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
