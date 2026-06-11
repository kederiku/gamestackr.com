import { forwardRef } from "react";
import { Text, TextInput, View } from "react-native";
import { useColors } from "@/lib/useThemeSync";

interface RecoveryCodeFieldProps {
  value: string;
  onChangeText: (value: string) => void;
  testID?: string;
  label?: string;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
}

/**
 * Champ de saisie d'un code de récupération au format XXXX-XXXX.
 * Insère automatiquement le tiret après 4 caractères alphanumériques pour
 * faciliter la saisie et le collage depuis un gestionnaire de mots de passe.
 *
 * Le `textContentType='none'` évite que iOS propose l'autofill "mot de passe"
 * sur ce champ (les codes de récupération ne sont pas des mots de passe).
 */
export const RecoveryCodeField = forwardRef<TextInput, RecoveryCodeFieldProps>(
  function RecoveryCodeField(
    { value, onChangeText, testID, label = "Code de récupération", autoFocus, onSubmitEditing },
    ref,
  ) {
    const colors = useColors();

    const handleChangeText = (raw: string) => {
      // Normalise : majuscules, alphanumérique uniquement.
      const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
      // Insère le tiret automatiquement après 4 caractères.
      const formatted = clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4, 8)}` : clean;
      onChangeText(formatted);
    };

    return (
      <View>
        <Text className="mb-2 font-medium text-sm text-text-muted">{label}</Text>
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          value={value}
          onChangeText={handleChangeText}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus={autoFocus}
          // maxLength couvre 4 chars + tiret + 4 chars = 9.
          maxLength={9}
          // 'none' évite l'autofill password iOS — ces codes ne sont pas
          // des mots de passe et l'autofill introduirait des caractères
          // non formatés (sans tiret).
          textContentType="none"
          autoComplete="off"
          returnKeyType="done"
          onSubmitEditing={onSubmitEditing}
          placeholder="XXXX-XXXX"
          placeholderTextColor={colors.textDim}
          className="h-14 rounded-xl bg-bg-elevated px-4 text-center font-mono text-lg text-text tracking-wider"
        />
      </View>
    );
  },
);
