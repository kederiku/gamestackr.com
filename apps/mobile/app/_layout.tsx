import "../global.css";

import { retryPolicy } from "@gamestackr/api-client";
import { STALE_TIMES } from "@gamestackr/constants";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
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
import { useMigrateLocalFavoritesOnLogin } from "@/favorites/useMigrateLocalFavoritesOnLogin";
import { setupOnlineManager } from "@/lib/network";
import { usePreferencesStore } from "@/lib/preferences";
import { useEffectiveColorScheme, useThemeSync } from "@/lib/useThemeSync";
import { OnboardingGate } from "@/onboarding/OnboardingGate";
import { useMigrateLocalWatchOnLogin } from "@/watch/useMigrateLocalWatchOnLogin";

// Bootstrap : applique dark immédiatement (avant hydration des prefs) pour
// éviter un flash light. useThemeSync prend ensuite le relais selon le réglage
// utilisateur persisté.
colorScheme.set("dark");

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // `retryPolicy` partagée web/mobile (api-client) : retry seulement sur
      // erreurs réseau / 5xx, jamais sur 4xx (déterministes), 2 tentatives max.
      retry: retryPolicy,
      staleTime: STALE_TIMES.user,
      gcTime: 5 * 60 * 1000,
      // Au retour online (OfflineBanner détecte la reco), refetch les queries
      // marquées stale pour éviter d'afficher du contenu obsolète.
      refetchOnReconnect: "always",
    },
  },
});

/** Migration des données locales anonymes → compte au login (favoris +
 *  historique de visionnage AsyncStorage poussés en bulk, puis purgés). No-op
 *  si non connecté ou si le storage est vide. 1 run par session — équivalent
 *  mobile du montage des hooks `useMigrateLocal*OnLogin` dans le `_layout`
 *  web. Doit vivre sous le QueryClientProvider (mutations api). */
function LocalDataMigrations() {
  useMigrateLocalFavoritesOnLogin();
  useMigrateLocalWatchOnLogin();
  return null;
}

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
              <LocalDataMigrations />
            </ToastProvider>
          </QueryClientProvider>
        </RootErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
