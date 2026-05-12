import "../global.css";

import { STALE_TIMES } from "@gamestackr/constants";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type Href, Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "@/auth/store";
import { OfflineBanner } from "@/components/OfflineBanner";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";
import { ThemeBoundary } from "@/components/ThemeBoundary";
import { ToastProvider, useToast } from "@/components/Toast";
import { setupOnlineManager } from "@/lib/network";
import { usePreferencesStore } from "@/lib/preferences";
import { useEffectiveColorScheme, useThemeSync } from "@/lib/useThemeSync";

// Bootstrap : applique dark immédiatement (avant hydration des prefs) pour
// éviter un flash light. useThemeSync prend ensuite le relais selon le réglage
// utilisateur persisté.
colorScheme.set("dark");

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: STALE_TIMES.user,
    },
  },
});

function SessionExpiredToast() {
  const toast = useToast();
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const clearSessionExpired = useAuthStore((s) => s.clearSessionExpired);

  useEffect(() => {
    if (sessionExpired) {
      toast.show("Session expirée", "info");
      clearSessionExpired();
    }
  }, [sessionExpired, clearSessionExpired, toast]);

  return null;
}

function OnboardingGate() {
  const router = useRouter();
  const segments = useSegments();
  const hydrated = usePreferencesStore((s) => s.hydrated);
  const completed = usePreferencesStore((s) => s.onboardingCompleted);

  useEffect(() => {
    if (!hydrated) return;
    if (completed) return;
    const onOnboarding = (segments[0] as string | undefined) === "onboarding";
    if (!onOnboarding) {
      router.replace("/onboarding" as Href);
    }
  }, [hydrated, completed, segments, router]);

  return null;
}

function ThemedStatusBarAndStack() {
  useThemeSync();
  const scheme = useEffectiveColorScheme();
  return (
    <ThemeBoundary>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: scheme === "dark" ? "#0a0a0a" : "#ffffff",
          },
          animation: "fade",
        }}
      />
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
    </ThemeBoundary>
  );
}

export default function RootLayout() {
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydratePreferences = usePreferencesStore((s) => s.hydrate);

  useEffect(() => {
    hydrateAuth();
    hydratePreferences();
  }, [hydrateAuth, hydratePreferences]);

  useEffect(() => setupOnlineManager(), []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <RootErrorBoundary queryClient={queryClient}>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <ThemedStatusBarAndStack />
              <OfflineBanner />
              <OnboardingGate />
              <SessionExpiredToast />
            </ToastProvider>
          </QueryClientProvider>
        </RootErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
