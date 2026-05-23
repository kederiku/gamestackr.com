import type { QueryClient } from "@tanstack/react-query";
import * as Updates from "expo-updates";
import { AlertTriangle, RotateCw } from "lucide-react-native";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface Props {
  children: ReactNode;
  queryClient: QueryClient;
}

interface State {
  error: Error | null;
}

/**
 * Boundary global. Sans ce filet, une exception au render d'un écran
 * déchire tout l'arbre React → écran blanc, JS thread mort, l'utilisateur
 * doit kill l'app. Ici on capture l'erreur et on propose un Reload.
 *
 * Pas de remontée tierce (Sentry/Bugsnag) volontairement écartée pour
 * cette phase — voir audit A.1. Si on l'ajoute, hook `componentDidCatch`.
 *
 * Class component obligatoire : React n'expose toujours pas d'équivalent
 * hooks pour `componentDidCatch` / `getDerivedStateFromError`.
 */
export class RootErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (__DEV__) {
      console.error("[RootErrorBoundary]", error, info.componentStack);
    }
  }

  handleRetry = () => {
    // Vide le cache query : si l'erreur venait d'une réponse API corrompue
    // qui a contaminé un selector React Query, repartir de zéro évite la
    // boucle "reload → même crash → reload".
    this.props.queryClient.clear();
    this.setState({ error: null });
  };

  handleReloadApp = async () => {
    // Updates.reloadAsync recharge le bundle JS sans tuer le process natif.
    // En dev (Expo Go / dev client), un fallback DevSettings.reload() serait
    // possible, mais on garde la prod path : c'est le bouton de dernier recours.
    try {
      await Updates.reloadAsync();
    } catch {
      // Si reloadAsync échoue (ex: pas dans un build Updates-enabled),
      // on retombe au moins sur le retry de la query cache.
      this.handleRetry();
    }
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        className="flex-1 items-center justify-center bg-bg px-6"
      >
        <View className="mb-6 size-16 items-center justify-center rounded-full bg-bg-elevated">
          <AlertTriangle size={32} color="#ef4444" strokeWidth={2} />
        </View>
        <Text className="text-center font-bold text-text text-xl">
          Quelque chose s'est mal passé
        </Text>
        <Text className="mt-2 text-center text-sm text-text-muted">
          L'application a rencontré une erreur inattendue. Tu peux réessayer ou recharger
          l'application.
        </Text>

        {__DEV__ ? (
          <View className="mt-4 max-w-full rounded-lg border border-bg-divider bg-bg-elevated p-3">
            <Text className="font-mono text-text-muted text-xs" numberOfLines={6}>
              {error.message}
            </Text>
          </View>
        ) : null}

        <View className="mt-8 w-full max-w-xs gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Réessayer"
            onPress={this.handleRetry}
            className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-accent active:opacity-80"
          >
            <RotateCw size={18} color="white" strokeWidth={2.5} />
            <Text className="font-semibold text-base text-white">Réessayer</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Recharger l'application"
            onPress={this.handleReloadApp}
            className="h-12 items-center justify-center rounded-xl border border-bg-divider active:opacity-70"
          >
            <Text className="font-semibold text-base text-text">Recharger l'application</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }
}
