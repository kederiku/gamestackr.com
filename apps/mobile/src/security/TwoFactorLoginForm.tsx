import { useRef, useState } from "react";
import { Pressable, Text, type TextInput, View } from "react-native";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { useToast } from "@/components/Toast";
import { notifyError, tapLight } from "@/lib/haptics";
import { OtpField } from "./OtpField";
import { RecoveryCodeField } from "./RecoveryCodeField";

interface TwoFactorLoginFormProps {
  /** Token de session en attente (jamais persisté — vit en mémoire seulement). */
  pendingToken: string;
  /** Appelé après complétion réussie (session établie côté hook). */
  onSuccess: () => void;
}

/**
 * Deuxième étape du login quand la 2FA est active : saisie du code TOTP, ou
 * bascule vers un code de récupération. Le `pendingToken` reste en mémoire
 * (prop), jamais en SecureStore ni dans un log.
 */
export function TwoFactorLoginForm({ pendingToken, onSuccess }: TwoFactorLoginFormProps) {
  const toast = useToast();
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

  return (
    <View>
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
