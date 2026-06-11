import {
  PASSWORD_STRENGTH_LABELS,
  type PasswordStrength,
  passwordScore,
  passwordStrength,
} from "@gamestackr/utils";
import { Text, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";

interface PasswordStrengthMeterProps {
  password: string;
}

// Couleur de la barre dérivée du niveau qualitatif (pas du hex en dur :
// on lit la palette theme-aware via useColors).
function strengthColor(level: PasswordStrength, colors: ReturnType<typeof useColors>): string {
  switch (level) {
    case "weak":
      return colors.danger;
    case "medium":
      // `warning` (ambre) : sémantique "attention" sans alarmer. L'ancien violet
      // brand (`accentTo`) était trompeur — il évoque les actions validées,
      // pas un niveau intermédiaire. Token ajouté dans theme.ts + tailwind.config.js.
      return colors.warning;
    case "strong":
      return colors.success;
    default:
      return colors.bgDivider;
  }
}

/**
 * Indicateur visuel de force du mot de passe (barre 4 segments + libellé).
 * S'appuie sur le helper pur partagé `passwordStrength`/`passwordScore`
 * (@gamestackr/utils) — ce n'est qu'un retour visuel, la VRAIE validation
 * reste côté serveur. Masqué tant que le champ est vide.
 */
export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const colors = useColors();
  const level = passwordStrength(password);
  if (level === "empty") return null;

  const score = passwordScore(password);
  const color = strengthColor(level, colors);

  return (
    // `accessibilityLiveRegion="polite"` : le lecteur d'écran annonce le niveau
    // dès qu'il change. Le libellé (Faible/Moyen/Fort) est un TEXTE lu, jamais
    // une info portée par la seule couleur de la barre (a11y daltonisme).
    <View testID="password-strength" accessibilityLiveRegion="polite" className="mt-2">
      <View className="flex-row gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            className="h-1.5 flex-1 rounded-full"
            style={{ backgroundColor: i < score ? color : colors.bgDivider }}
          />
        ))}
      </View>
      <Text className="mt-1.5 text-xs" style={{ color }}>
        Force : {PASSWORD_STRENGTH_LABELS[level]}
      </Text>
    </View>
  );
}
