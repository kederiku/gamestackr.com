import { useRouter } from "expo-router";
import { Compass } from "lucide-react-native";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";

/**
 * Écran 404 — catch-all Expo Router (`+not-found`) des routes inconnues
 * (deep link cassé, lien périmé, restauration d'état nav invalide). Parité
 * avec la 404 web (apps/web/src/routes/not-found.tsx) : EmptyState boussole
 * + CTA « Retour à l'accueil ».
 *
 * Le CTA fait `router.replace("/(app)/(tabs)")` et non `"/"` : `app/index.tsx`
 * est un écran d'aiguillage post-hydratation (onboarding vs tabs), y revenir
 * re-passerait par sa logique de redirection. `replace` (pas `push`) : on ne
 * veut pas laisser la 404 dans l'historique de navigation.
 *
 * SafeAreaView : l'écran peut être monté hors stack (deep link directement en
 * root, Stack racine en `headerShown: false`) — il gère donc lui-même les
 * insets, comme les autres écrans hors tabs (onboarding, login).
 */
export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top", "bottom"]}>
      <View className="flex-1 items-center justify-center px-4">
        <EmptyState
          icon={Compass}
          title="Page introuvable"
          description="Cette page n'existe pas ou a été déplacée."
          action={
            <View className="w-64">
              <GradientButton
                label="Retour à l'accueil"
                onPress={() => router.replace("/(app)/(tabs)")}
              />
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}
