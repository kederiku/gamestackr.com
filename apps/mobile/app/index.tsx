import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuthStore } from "@/auth/store";
import { usePreferencesStore } from "@/lib/preferences";

/**
 * Écran d'entrée. Plus de gate auth ici : la navigation est libre.
 * On attend juste que les stores soient hydratés, puis on redirige :
 * - vers /onboarding si l'utilisateur n'a jamais terminé l'intro
 * - sinon vers la home des tabs (mode authentifié ou anonyme)
 *
 * <OnboardingGate /> dans le root layout couvre les autres entrées
 * (deep links, etc.) avec la même logique.
 */
export default function Index() {
  const authStatus = useAuthStore((s) => s.status);
  const prefsHydrated = usePreferencesStore((s) => s.hydrated);
  const onboardingCompleted = usePreferencesStore((s) => s.onboardingCompleted);

  if (authStatus === "loading" || !prefsHydrated) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color="#a855f7" />
      </View>
    );
  }

  if (!onboardingCompleted) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(app)/(tabs)" />;
}
