import { type Href, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { usePreferencesStore } from "@/lib/preferences";

/** Garde de navigation : si l'utilisateur n'a pas terminé l'onboarding, on
 *  redirige automatiquement vers /onboarding (sauf s'il y est déjà). Ne
 *  redirige jamais avant que les préférences soient hydratées (sinon on
 *  flash entre routes au boot). */
export function OnboardingGate() {
  const router = useRouter();
  const segments = useSegments();
  const hydrated = usePreferencesStore((s) => s.hydrated);
  const completed = usePreferencesStore((s) => s.onboardingCompleted);

  useEffect(() => {
    if (!hydrated) return;
    if (completed) return;
    // Segments vide pendant le 1er tick d'Expo Router : on attend qu'ils
    // arrivent pour éviter de redirect alors qu'on est peut-être déjà
    // sur /onboarding. Cast en `string[]` car Expo Router type `segments`
    // comme tuple non-vide (`1 | 2 | 3 | 4 | 5`), ce qui empêche la
    // comparaison à 0 même si en pratique le tuple peut être vide au boot.
    const segs = segments as readonly string[];
    if (segs.length === 0) return;
    const onOnboarding = (segs[0] as string | undefined) === "onboarding";
    if (!onOnboarding) {
      router.replace("/onboarding" as Href);
    }
  }, [hydrated, completed, segments, router]);

  return null;
}
