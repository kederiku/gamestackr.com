import { forwardRef } from "react";
import { Text, TextInput, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";

interface OtpFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  testID?: string;
  /** Longueur attendue (6 pour TOTP/codes e-mail) — pilote `maxLength`. */
  length?: number;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  /** Hint affiché sous le champ (ex: "Code à 6 chiffres de ton app"). */
  hint?: string;
  /**
   * Comportement de la touche "Envoyer" du clavier.
   * Passer `'next'` quand le focus doit avancer vers un champ suivant
   * (ex: code TOTP → mot de passe dans TwoFactorSetupModal).
   * Défaut : `'done'` (ferme le clavier).
   */
  returnKeyType?: "done" | "next";
}

/**
 * Champ de saisie d'un code numérique (TOTP, vérification e-mail, reset).
 * Clavier numérique, `one-time-code` (autofill iOS depuis les SMS/Mail),
 * chiffres uniquement, espacé pour la lisibilité.
 */
export const OtpField = forwardRef<TextInput, OtpFieldProps>(function OtpField(
  {
    label,
    value,
    onChangeText,
    testID,
    length = 6,
    autoFocus,
    onSubmitEditing,
    hint,
    returnKeyType = "done",
  },
  ref,
) {
  const colors = useColors();

  return (
    <View>
      <Text className="mb-2 font-medium text-sm text-text-muted">{label}</Text>
      <TextInput
        ref={ref}
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        // Chiffres uniquement : on filtre toute saisie non numérique (collage
        // d'un code avec espaces/tirets inclus).
        onChangeText={(v) => onChangeText(v.replace(/\D/g, "").slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        maxLength={length}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        placeholder={"•".repeat(length)}
        placeholderTextColor={colors.textDim}
        className="h-14 rounded-xl bg-bg-elevated px-4 text-center font-mono text-text text-xl tracking-[8px]"
      />
      {hint ? <Text className="mt-2 text-text-muted text-xs">{hint}</Text> : null}
    </View>
  );
});
