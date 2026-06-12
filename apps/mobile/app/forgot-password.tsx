import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOutUp } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { AuthBackground } from "@/components/AuthBackground";
import { AuthGlassCard } from "@/components/AuthGlassCard";
import { AuthWordmark } from "@/components/AuthWordmark";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess, tapLight } from "@/lib/haptics";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { useColors } from "@/lib/useThemeSync";
import { OtpField } from "@/security/OtpField";
import { PasswordStrengthMeter } from "@/security/PasswordStrengthMeter";

type Step = "request" | "confirm";

/** Cooldown anti-spam UI avant de pouvoir renvoyer un code (parité web). */
const RESEND_COOLDOWN_S = 30;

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
 *    Raccourci « Vous avez déjà reçu un code ? » pour sauter directement à
 *    l'étape 2 (reprise du flow), actif seulement si l'e-mail est saisi.
 * 2. Saisie du code reçu + nouveau mot de passe → `useConfirmPasswordReset`,
 *    avec renvoi de code (cooldown 30 s, même pattern que verify-email).
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useColors();
  const reduceMotion = useReduceMotionEnabled();
  const codeRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const requestReset = api.useRequestPasswordReset();
  const confirmReset = api.useConfirmPasswordReset();

  // Décompte du cooldown de renvoi (tick chaque seconde tant que > 0) —
  // même pattern que verify-email.tsx.
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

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

  // Renvoi du code à l'étape confirm — sans perdre le code ni le mot de passe
  // déjà saisis (contrairement au détour « Modifier » → re-submit).
  const handleResend = () => {
    if (requestReset.isPending || cooldown > 0 || email.trim().length === 0) return;
    tapLight();
    requestReset.mutate(
      { email: email.trim() },
      {
        onSuccess: () => {
          // Anti-énumération : message neutre, on ne révèle pas si l'e-mail existe.
          toast.show("Si un compte existe, un nouveau code a été envoyé", "info");
          setCooldown(RESEND_COOLDOWN_S);
        },
        onError: () => {
          notifyError();
          toast.show("Le renvoi a échoué", "error");
        },
      },
    );
  };

  // Raccourci reprise du flow : l'utilisateur a déjà reçu un code (session
  // précédente). UX retenue : actif seulement si l'e-mail est saisi — l'étape
  // confirm consomme l'e-mail de cette étape (bandeau lecture seule + lien
  // « Modifier ») ; on garde ainsi une source unique pour l'e-mail plutôt que
  // de dupliquer un champ éditable à l'étape 2. Aucun envoi déclenché, donc
  // pas de cooldown posé : « Renvoyer un code » reste immédiatement utilisable.
  const canSkipToConfirm = email.trim().length > 0;
  const handleSkipToConfirm = () => {
    if (!canSkipToConfirm) return;
    tapLight();
    setErrorMessage(null);
    setStep("confirm");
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

  const fadeDuration = reduceMotion ? 0 : 280;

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
    <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
      <AuthBackground>
        <ScreenHeader showBack />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          >
            <View className="px-4 py-6">
              {/* Wordmark discret — page utilitaire, pas de tagline */}
              <View className="mb-6 items-center">
                <AuthWordmark size="small" />
              </View>

              {step === "request" ? (
                // Étape 1 : saisie e-mail
                <Animated.View
                  key="request"
                  entering={FadeIn.duration(fadeDuration)}
                  exiting={FadeOutUp.duration(fadeDuration)}
                >
                  <AuthGlassCard>
                    <View className="mb-6">
                      <Text className="font-bold text-2xl text-text">Mot de passe oublié</Text>
                      <Text className="mt-2 text-sm text-text-muted">
                        Saisis ton adresse e-mail pour recevoir un code de réinitialisation.
                      </Text>
                    </View>

                    <StepDots />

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

                    {/* Raccourci vers l'étape confirm — parité web (« Vous avez
                        déjà reçu un code ? »). Actif seulement si e-mail saisi. */}
                    <Pressable
                      testID="forgot-skip-to-confirm"
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !canSkipToConfirm }}
                      disabled={!canSkipToConfirm}
                      onPress={handleSkipToConfirm}
                      className="mt-6"
                      style={{ opacity: canSkipToConfirm ? 1 : 0.5 }}
                    >
                      <Text className="text-center text-sm text-text-muted">
                        Vous avez déjà reçu un code ?{" "}
                        <Text className="text-accent">Passer à l'étape suivante</Text>
                      </Text>
                    </Pressable>
                  </AuthGlassCard>
                </Animated.View>
              ) : (
                // Étape 2 : saisie code + nouveau mot de passe
                // FadeInDown signale visuellement la progression vers l'étape suivante.
                <Animated.View key="confirm" entering={FadeInDown.duration(fadeDuration)}>
                  <AuthGlassCard>
                    <View className="mb-6">
                      <Text className="font-bold text-2xl text-text">Réinitialisation</Text>
                      <Text className="mt-2 text-sm text-text-muted">
                        Saisis le code reçu par e-mail puis ton nouveau mot de passe.
                      </Text>
                    </View>

                    <StepDots />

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

                    {/* Renvoi de code avec cooldown — même pattern que
                        verify-email.tsx (et parité web mot-de-passe-oublie). */}
                    <Pressable
                      testID="forgot-resend"
                      accessibilityRole="button"
                      accessibilityState={{ disabled: cooldown > 0 || requestReset.isPending }}
                      disabled={cooldown > 0 || requestReset.isPending}
                      onPress={handleResend}
                      className="mt-6"
                      style={{ opacity: cooldown > 0 ? 0.5 : 1 }}
                    >
                      <Text className="text-center text-sm text-text-muted">
                        {cooldown > 0 ? (
                          `Renvoyer un code (${cooldown}s)`
                        ) : (
                          <>
                            Pas reçu ? <Text className="text-accent">Renvoyer un code</Text>
                          </>
                        )}
                      </Text>
                    </Pressable>
                  </AuthGlassCard>
                </Animated.View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </AuthBackground>
    </SafeAreaView>
  );
}
