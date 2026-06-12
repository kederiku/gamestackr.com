import { useLocalSearchParams, useRouter } from "expo-router";
import { MailCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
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

const RESEND_COOLDOWN_S = 30;

/**
 * Vérification du compte par CODE (remplace le lien e-mail). Atteint après
 * l'inscription avec `?email=`, OU en accès direct sans param (reprise du
 * flow après avoir quitté l'app) : l'e-mail devient alors saisissable —
 * parité web (verifier-email.tsx). L'utilisateur saisit le code reçu
 * (`useVerifyEmail`) ; un renvoi (`useRequestEmailCode`) est disponible après
 * un court cooldown. Réponse neutre anti-énumération sur le renvoi.
 */
export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const toast = useToast();
  const colors = useColors();
  const reduceMotion = useReduceMotionEnabled();

  // Param présent (arrivée depuis l'inscription) → e-mail figé, on affiche
  // « Nous avons envoyé un code à … ». Absent (accès direct / deep link) →
  // champ e-mail éditable, sinon l'écran serait mort (submit + renvoi gated
  // sur l'e-mail).
  const hasEmailParam = Boolean(emailParam?.trim());
  const [email, setEmail] = useState((emailParam ?? "").trim());
  const [code, setCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const verifyEmail = api.useVerifyEmail();
  const requestCode = api.useRequestEmailCode();

  const targetEmail = email.trim();

  // Décompte du cooldown de renvoi (tick chaque seconde tant que > 0).
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = () => {
    if (verifyEmail.isPending || code.length !== 6 || targetEmail.length === 0) return;
    setErrorMessage(null);
    verifyEmail.mutate(
      { email: targetEmail, code },
      {
        onSuccess: () => {
          notifySuccess();
          toast.show("Compte vérifié — tu peux te connecter", "success");
          router.replace("/login");
        },
        onError: () => {
          notifyError();
          setErrorMessage("Code invalide ou expiré.");
        },
      },
    );
  };

  const handleResend = () => {
    if (requestCode.isPending || cooldown > 0 || targetEmail.length === 0) return;
    tapLight();
    requestCode.mutate(
      { email: targetEmail },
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

  const fadeDuration = reduceMotion ? 0 : 280;

  return (
    <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
      <AuthBackground>
        <ScreenHeader showBack />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <Animated.View
            entering={FadeIn.duration(fadeDuration)}
            className="flex-1 justify-center px-4 py-6"
          >
            {/* Wordmark discret — page utilitaire, pas de tagline */}
            <View className="mb-6 items-center">
              <AuthWordmark size="small" />
            </View>

            <AuthGlassCard>
              {/* Icône contextuelle Mail */}
              <View className="mb-6 items-center">
                <View className="mb-3 h-14 w-14 items-center justify-center rounded-2xl bg-bg-elevated">
                  <MailCheck size={28} color={colors.accentTo} strokeWidth={2} />
                </View>
                <Text className="font-bold text-2xl text-text">Vérifie ton e-mail</Text>
                <Text className="mt-2 text-center text-sm text-text-muted">
                  {hasEmailParam
                    ? `Nous avons envoyé un code à ${targetEmail}.`
                    : "Saisis ton adresse e-mail et le code reçu."}
                </Text>
              </View>

              {/* Accès direct (sans param) : champ e-mail saisissable, sinon
                  submit et renvoi resteraient désactivés à jamais. */}
              {!hasEmailParam ? (
                <View className="mb-5">
                  <Text className="mb-2 font-medium text-sm text-text-muted">Adresse e-mail</Text>
                  <TextInput
                    testID="verify-email-input"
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
                    returnKeyType="next"
                    placeholder="toi@exemple.com"
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                </View>
              ) : null}

              <OtpField
                testID="verify-code"
                label="Code de vérification"
                value={code}
                autoFocus={hasEmailParam}
                hint="Code à 6 chiffres."
                onChangeText={(v) => {
                  if (errorMessage) setErrorMessage(null);
                  setCode(v);
                }}
                onSubmitEditing={handleVerify}
              />

              {errorMessage ? (
                <Text accessibilityLiveRegion="polite" className="mt-3 text-danger text-sm">
                  {errorMessage}
                </Text>
              ) : null}

              <View className="mt-8">
                <GradientButton
                  testID="verify-submit"
                  label="Confirmer le code"
                  loading={verifyEmail.isPending}
                  disabled={code.length !== 6 || targetEmail.length === 0}
                  onPress={handleVerify}
                />
              </View>

              <Pressable
                testID="verify-resend"
                accessibilityRole="button"
                accessibilityState={{ disabled: cooldown > 0 || requestCode.isPending }}
                disabled={cooldown > 0 || requestCode.isPending}
                onPress={handleResend}
                className="mt-6"
                style={{ opacity: cooldown > 0 ? 0.5 : 1 }}
              >
                <Text className="text-center text-sm text-text-muted">
                  {cooldown > 0 ? (
                    `Renvoyer le code (${cooldown}s)`
                  ) : (
                    <>
                      Pas reçu ? <Text className="text-accent">Renvoyer le code</Text>
                    </>
                  )}
                </Text>
              </Pressable>
            </AuthGlassCard>
          </Animated.View>
        </KeyboardAvoidingView>
      </AuthBackground>
    </SafeAreaView>
  );
}
