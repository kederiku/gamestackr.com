/**
 * AuthWordmark — logo de marque pour les écrans d'authentification.
 *
 * Traitement visuel aligné sur Header.tsx web :
 *   - Icône Gamepad2 dans un container gradient (accent-from/20 → accent-to/20)
 *     avec ring accent-to/30 — même recette que le header web.
 *   - "Game" en text-text, "stackr" en accent-to — gradient textuel natif sans
 *     MaskedView (non installé). Simple mais lisible et fidèle à la signature.
 *   - Un peu plus grand que le header (icône hero 36px au lieu de 18px).
 *
 * Cliquable : onPress pointe vers l'accueil. Sur les pages auth, le bouton
 * Retour est déjà présent dans le ScreenHeader — le wordmark sert ici d'ancre
 * de marque, pas de navigation principale.
 */
import { LinearGradient } from "expo-linear-gradient";
import { Gamepad2 } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { DARK_COLORS } from "@/lib/theme";

interface AuthWordmarkProps {
  /** onPress : optionnel. Absent sur verify/reset où le wordmark est plus discret. */
  onPress?: () => void;
  /** size : "large" (login/register, par défaut) ou "small" (verify/reset). */
  size?: "large" | "small";
}

export function AuthWordmark({ onPress, size = "large" }: AuthWordmarkProps) {
  const iconSize = size === "large" ? 36 : 24;
  const containerSize = size === "large" ? 64 : 44;
  const textSize = size === "large" ? 28 : 20;
  const containerRadius = size === "large" ? 16 : 12;

  const content = (
    <View className="items-center">
      {/* Container icône : gradient très léger accent-from → accent-to + ring subtil */}
      <LinearGradient
        colors={[`${DARK_COLORS.accentFrom}33`, `${DARK_COLORS.accentTo}33`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: containerSize,
          height: containerSize,
          borderRadius: containerRadius,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 1,
          borderColor: `${DARK_COLORS.accentTo}4D`,
          marginBottom: size === "large" ? 12 : 8,
        }}
      >
        <Gamepad2 size={iconSize} color={DARK_COLORS.accentTo} strokeWidth={2} />
      </LinearGradient>

      {/* Wordmark texte : "Game" neutre + "stackr" en accent-to */}
      <View className="flex-row items-baseline">
        <Text
          style={{
            fontSize: textSize,
            fontWeight: "700",
            letterSpacing: -0.5,
            color: DARK_COLORS.text,
          }}
        >
          Game
        </Text>
        <Text
          style={{
            fontSize: textSize,
            fontWeight: "700",
            letterSpacing: -0.5,
            color: DARK_COLORS.accentTo,
          }}
        >
          stackr
        </Text>
      </View>
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Gamestackr — retour à l'accueil"
      onPress={onPress}
      className="active:opacity-80"
    >
      {content}
    </Pressable>
  );
}
