import { ChevronLeft } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, Text, type TextInput, View } from "react-native";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { useToast } from "@/components/Toast";
import { notifyError, tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { OtpField } from "./OtpField";
import { RecoveryCodeField } from "./RecoveryCodeField";

interface TwoFactorLoginFormProps {
  /** Token de session en attente (jamais persisté — vit en mémoire seulement). */
  pendingToken: string;
  /** Nom d'utilisateur de l'étape credentials — rappel du compte concerné. */
  username: string;
  /** Retour in-flow vers l'étape credentials (le parent efface le pendingToken
   *  sans démonter l'écran login : les identifiants saisis sont conservés). */
  onBack: () => void;
  /** Appelé après complétion réussie (session établie côté hook). */
  onSuccess: () => void;
}

/**
 * Deuxième étape du login quand la 2FA est active : saisie du code TOTP, ou
 * bascule vers un code de récupération. Le `pendingToken` reste en mémoire
 * (prop), jamais en SecureStore ni dans un log.
 */
export function TwoFactorLoginForm({
  pendingToken,
  username,
  onBack,
  onSuccess,
}: TwoFactorLoginFormProps) {
  const toast = useToast();
  const colors = useColors();
  const recoveryRef = useRef<TextInput>(null);
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const complete = api.useCompleteTwoFactorLogin();

  const trimmedRecovery = recoveryCode.trim();
  const canSubmit = useRecovery ? trimmedRecovery.length > 0 : code.length === 6;

  const handleSubmit = () => {
    if (complete.isPending || !canSubmit) return;
    setErrorMessage(null);
    complete.mutate(
      useRecovery ? { pendingToken, recoveryCode: trimmedRecovery } : { pendingToken, code },
      {
        onSuccess: () => onSuccess(),
        onError: () => {
          notifyError();
          setErrorMessage(
            useRecovery ? "Code de récupération invalide." : "Code invalide ou expiré.",
          );
          toast.show("Code invalide", "error");
        },
      },
    );
  };

  const toggleMode = () => {
    tapLight();
    setErrorMessage(null);
    setUseRecovery((v) => !v);
  };

  const handleBack = () => {
    tapLight();
    onBack();
  };

  return (
    <View>
      {/* Retour in-flow — premier élément interactif (parité web : bouton
          au-dessus du header). Ne démonte pas l'écran login parent. */}
      <Pressable
        testID="twofa-back"
        accessibilityRole="button"
        accessibilityLabel="Retour à la connexion"
        onPress={handleBack}
        hitSlop={8}
        className="mb-6 flex-row items-center gap-1 self-start"
      >
        <ChevronLeft size={16} color={colors.textMuted} strokeWidth={2} />
        <Text className="text-sm text-text-muted">Retour à la connexion</Text>
      </Pressable>

      <View className="mb-8 items-center">
        {/* Eyebrow contextuel — ancre l'utilisateur dans le flow à deux étapes. */}
        <Text className="mb-2 font-mono text-xs text-text-dim uppercase tracking-wider">
          Étape 2 · Double authentification
        </Text>
        <Text className="font-bold text-2xl text-text">Vérification en deux étapes</Text>
        <Text className="mt-2 text-center text-sm text-text-muted">
          {useRecovery
            ? "Saisis l'un de tes codes de récupération."
            : "Saisis le code à 6 chiffres de ton application d'authentification."}
        </Text>
        {/* Rappel du compte concerné — mode TOTP uniquement (parité web :
            en mode récupération le sous-titre suffit). */}
        {!useRecovery && username ? (
          <Text testID="twofa-account" className="mt-1 text-center text-sm text-text-dim">
            Code pour @{username}
          </Text>
        ) : null}
      </View>

      {useRecovery ? (
        <RecoveryCodeField
          ref={recoveryRef}
          testID="twofa-recovery"
          value={recoveryCode}
          autoFocus
          onChangeText={(v) => {
            if (errorMessage) setErrorMessage(null);
            setRecoveryCode(v);
          }}
          onSubmitEditing={handleSubmit}
        />
      ) : (
        <OtpField
          testID="twofa-code"
          label="Code de vérification"
          value={code}
          autoFocus
          onChangeText={(v) => {
            if (errorMessage) setErrorMessage(null);
            setCode(v);
          }}
          onSubmitEditing={handleSubmit}
        />
      )}

      {errorMessage ? (
        <Text accessibilityLiveRegion="polite" className="mt-3 text-danger text-sm">
          {errorMessage}
        </Text>
      ) : null}

      <View className="mt-8">
        <GradientButton
          testID="twofa-submit"
          label={useRecovery ? "Utiliser ce code de récupération" : "Confirmer le code"}
          loading={complete.isPending}
          disabled={!canSubmit}
          onPress={handleSubmit}
        />
      </View>

      <Pressable
        testID="twofa-toggle-mode"
        accessibilityRole="button"
        onPress={toggleMode}
        className="mt-6"
      >
        <Text className="text-center text-sm text-accent">
          {useRecovery ? "Utiliser un code de l'application" : "Utiliser un code de récupération"}
        </Text>
      </Pressable>
    </View>
  );
}
