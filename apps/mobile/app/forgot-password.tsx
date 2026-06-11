import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { OtpField } from "@/security/OtpField";
import { PasswordStrengthMeter } from "@/security/PasswordStrengthMeter";

type Step = "request" | "confirm";

// Réponse 400 du backend sur un nouveau mot de passe trop faible.
function passwordError(error: unknown): string | null {
  const body = (error as { body?: { new_password?: string[] } } | undefined)?.body;
  const messages = body?.new_password;
  if (Array.isArray(messages) && messages.length > 0) return messages.join(" ");
  return null;
}

/**
 * Mot de passe oublié — deux étapes.
 * 1. Saisie de l'e-mail → `useRequestPasswordReset` (réponse neutre
 *    anti-énumération : on affiche toujours « si un compte existe… »).
 * 2. Saisie du code reçu + nouveau mot de passe → `useConfirmPasswordReset`.
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useColors();
  const codeRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestReset = api.useRequestPasswordReset();
  const confirmReset = api.useConfirmPasswordReset();

  const handleRequest = () => {
    if (requestReset.isPending || email.trim().length === 0) return;
    setErrorMessage(null);
    requestReset.mutate(
      { email: email.trim() },
      {
        onSuccess: () => {
          // Anti-énumération : on bascule toujours sur l'étape code, sans
          // confirmer ni infirmer l'existence du compte.
          notifySuccess();
          toast.show("Si un compte existe, un code a été envoyé", "info");
          setStep("confirm");
        },
        onError: () => {
          notifyError();
          setErrorMessage("Une erreur est survenue. Réessaie.");
        },
      },
    );
  };

  const handleConfirm = () => {
    if (confirmReset.isPending) return;
    if (code.length !== 6 || newPassword.length === 0) return;
    setErrorMessage(null);
    confirmReset.mutate(
      { email: email.trim(), code, new_password: newPassword },
      {
        onSuccess: () => {
          notifySuccess();
          toast.show("Mot de passe réinitialisé", "success");
          router.replace("/login");
        },
        onError: (error) => {
          notifyError();
          setErrorMessage(
            passwordError(error) ?? "Code invalide ou expiré, ou mot de passe trop faible.",
          );
        },
      },
    );
  };

  /** Indicateur de progression 2 étapes — 2 segments h-1 */
  const StepDots = () => (
    <View className="mb-6 flex-row gap-2">
      <View className="h-1 flex-1 rounded-full bg-accent-to" />
      <View
        className={`h-1 flex-1 rounded-full ${step === "confirm" ? "bg-accent-to" : "bg-bg-chip"}`}
      />
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top", "bottom"]}>
      <ScreenHeader showBack />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
        >
          <View className="px-4 py-8">
            <View className="mb-8">
              <Text className="font-bold text-2xl text-text">Mot de passe oublié</Text>
              <Text className="mt-2 text-sm text-text-muted">
                {step === "request"
                  ? "Saisis ton adresse e-mail pour recevoir un code de réinitialisation."
                  : "Saisis le code reçu par e-mail puis ton nouveau mot de passe."}
              </Text>
            </View>

            <StepDots />

            {step === "request" ? (
              <View>
                <Text className="mb-2 font-medium text-sm text-text-muted">Adresse e-mail</Text>
                <TextInput
                  testID="forgot-email"
                  value={email}
                  onChangeText={(v) => {
                    if (errorMessage) setErrorMessage(null);
                    setEmail(v);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                  keyboardType="email-address"
                  autoComplete="email"
                  returnKeyType="done"
                  onSubmitEditing={handleRequest}
                  placeholder="toi@exemple.com"
                  placeholderTextColor={colors.textDim}
                  className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                />

                {errorMessage ? (
                  <Text accessibilityLiveRegion="polite" className="mt-3 text-danger text-sm">
                    {errorMessage}
                  </Text>
                ) : null}

                <View className="mt-8">
                  <GradientButton
                    testID="forgot-request-submit"
                    label="Envoyer le code"
                    loading={requestReset.isPending}
                    disabled={email.trim().length === 0}
                    onPress={handleRequest}
                  />
                </View>
              </View>
            ) : (
              <View>
                {/* Bandeau e-mail — confirme la destination + lien retour si
                    l'utilisateur veut corriger une faute de frappe. */}
                <Text className="mb-5 text-center text-xs text-text-dim">
                  Code envoyé à {email.trim()} ·{" "}
                  <Text
                    accessibilityRole="button"
                    className="text-accent"
                    onPress={() => {
                      setStep("request");
                      setCode("");
                      setNewPassword("");
                      setErrorMessage(null);
                    }}
                  >
                    Modifier
                  </Text>
                </Text>

                <OtpField
                  ref={codeRef}
                  testID="forgot-code"
                  label="Code reçu par e-mail"
                  value={code}
                  autoFocus
                  hint="Code à 6 chiffres."
                  onChangeText={(v) => {
                    if (errorMessage) setErrorMessage(null);
                    setCode(v);
                  }}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />

                <View className="mt-5">
                  <Text className="mb-2 font-medium text-sm text-text-muted">
                    Nouveau mot de passe
                  </Text>
                  <TextInput
                    ref={passwordRef}
                    testID="forgot-new-password"
                    value={newPassword}
                    onChangeText={(v) => {
                      if (errorMessage) setErrorMessage(null);
                      setNewPassword(v);
                    }}
                    secureTextEntry
                    autoComplete="new-password"
                    returnKeyType="done"
                    onSubmitEditing={handleConfirm}
                    placeholder="••••••••"
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                  <PasswordStrengthMeter password={newPassword} />
                </View>

                {errorMessage ? (
                  <Text accessibilityLiveRegion="polite" className="mt-3 text-danger text-sm">
                    {errorMessage}
                  </Text>
                ) : null}

                <View className="mt-8">
                  <GradientButton
                    testID="forgot-confirm-submit"
                    label="Réinitialiser le mot de passe"
                    loading={confirmReset.isPending}
                    disabled={code.length !== 6 || newPassword.length === 0}
                    onPress={handleConfirm}
                  />
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
