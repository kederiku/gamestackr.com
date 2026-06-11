/**
 * AuthGlassCard — carte semi-transparente avec effet verre pour les formulaires
 * d'authentification.
 *
 * Implémentation :
 *   - `BlurView` (tint dark, intensity 60) comme surface principale.
 *   - Un overlay semi-opaque (rgba 0a0a0a / 0.55) par-dessus pour garantir
 *     le contraste texte/fond ≥ 4.5:1 (AA) même si le blur est insuffisant.
 *   - Bordure subtile `rgba(255,255,255,0.08)` = séparateur avec l'arrière-plan.
 *
 * A11y : le BlurView est purement décoratif — tous les éléments interactifs
 * restent dans les enfants avec leur propre a11y.
 */
import { BlurView } from "expo-blur";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

interface AuthGlassCardProps {
  children: ReactNode;
}

export function AuthGlassCard({ children }: AuthGlassCardProps) {
  return (
    <BlurView tint="dark" intensity={60} style={styles.blur}>
      {/* Overlay semi-opaque pour garantir AA contraste texte/fond.
          bg-bg (#0a0a0a) à 55% d'opacité : combiné au blur, assure
          un fond effectif suffisamment sombre pour text-text (#f5f5f7). */}
      <View style={styles.overlay}>{children}</View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  blur: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  overlay: {
    backgroundColor: "rgba(10,10,10,0.55)",
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
});
