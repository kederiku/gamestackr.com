/**
 * AuthBackground — fond lumineux avec halos dégradé signature bleu→violet.
 *
 * Les halos sont implémentés via deux `LinearGradient` (radial simulé :
 * diagonale circulaire + transparence totale vers les bords) positionnés en
 * absolute derrière le contenu. Ils sont :
 *   - pointerEvents="none" + accessible={false} → ne captent ni clics ni
 *     events d'accessibilité (éléments purement décoratifs).
 *   - Halo top-left : bleu-violet, discret, sur le coin haut droit de l'écran.
 *   - Halo bottom-right : violet-bleu, discret, bas gauche.
 *
 * Usage : wrappé autour du contenu de plein écran auth. Les enfants se
 * positionnent par-dessus naturellement (pas de z-index supplémentaire requis).
 */
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { GRADIENT_COLORS_DARK } from "@/lib/theme";

interface AuthBackgroundProps {
  children: ReactNode;
}

export function AuthBackground({ children }: AuthBackgroundProps) {
  return (
    <View style={styles.container}>
      {/* Halo top-right : bleu → violet → transparent
          Positionné en haut à droite pour un éclairage naturel "coin supérieur".
          opacity 0.18 = discret mais perceptible sur fond #0a0a0a. */}
      <LinearGradient
        accessible={false}
        pointerEvents="none"
        colors={[`${GRADIENT_COLORS_DARK[0]}2E`, `${GRADIENT_COLORS_DARK[1]}1A`, "transparent"]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.haloTopRight}
      />
      {/* Halo bottom-left : violet → bleu → transparent
          Positionné en bas à gauche, couleurs inversées pour équilibrer le fond. */}
      <LinearGradient
        accessible={false}
        pointerEvents="none"
        colors={[`${GRADIENT_COLORS_DARK[1]}26`, `${GRADIENT_COLORS_DARK[0]}14`, "transparent"]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={styles.haloBottomLeft}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0a0a0a",
  },
  // Halo top-right : grand carré qui couvre le coin supérieur droit.
  // 70% de la largeur d'écran → taille généreuse sans envahir le centre.
  haloTopRight: {
    position: "absolute",
    top: -60,
    right: -60,
    width: 360,
    height: 360,
    borderRadius: 180,
  },
  // Halo bottom-left : légèrement plus petit pour équilibrer sans surcharger.
  haloBottomLeft: {
    position: "absolute",
    bottom: -80,
    left: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
});
