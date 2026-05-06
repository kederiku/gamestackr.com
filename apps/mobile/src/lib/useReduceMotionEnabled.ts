import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Lit la préférence système "Réduire les animations" (iOS Settings >
 * Accessibility > Motion > Reduce Motion ; Android Settings > Accessibility
 * > Remove animations) et reste à jour si l'utilisateur change le réglage
 * pendant que l'app tourne.
 *
 * Les composants animés (HomeRow FadeIn, Skeleton shimmer, etc.) doivent
 * désactiver leurs animations quand cette valeur est `true` — boucle
 * shimmer infinie ou fade-in à chaque mount peuvent provoquer des malaises
 * vestibulaires chez certains utilisateurs. */
export function useReduceMotionEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let isMounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (isMounted) setEnabled(value);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setEnabled);
    return () => {
      isMounted = false;
      sub.remove();
    };
  }, []);

  return enabled;
}
