import { LEGAL_URLS } from "@gamestackr/constants";
import { parseRegisterErrors, type RegisterFieldErrors } from "@gamestackr/utils";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Check } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError } from "@/api/client";
import { api } from "@/api/queries";
import { safeNext } from "@/auth/safeNext";
import { useAuthStore } from "@/auth/store";
import { AuthBackground } from "@/components/AuthBackground";
import { AuthGlassCard } from "@/components/AuthGlassCard";
import { AuthWordmark } from "@/components/AuthWordmark";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess } from "@/lib/haptics";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { useColors } from "@/lib/useThemeSync";
import { PasswordStrengthMeter } from "@/security/PasswordStrengthMeter";

export default function RegisterScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const toast = useToast();
  const colors = useColors();
  const reduceMotion = useReduceMotionEnabled();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  // Erreurs serveur par champ (posées dans `onError`, effacées au changement de
  // champ et au succès) — même mécanisme que le web (register.tsx).
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const register = api.useRegister();
  const authStatus = useAuthStore((s) => s.status);

  const passwordsMismatch = confirm.length > 0 && password !== confirm;
  const canSubmit =
    Boolean(username && email && password && confirm) &&
    !passwordsMismatch &&
    accepted &&
    !register.isPending;

  const handleSubmit = () => {
    if (!canSubmit) return;
    register.mutate(
      { username, email, password, accept_terms: accepted },
      {
        onSuccess: () => {
          // Double opt-in : compte inactif tant que l'e-mail n'est pas vérifié.
          // Pas d'auto-login → on dirige vers l'écran de saisie du code de
          // vérification (le code part par e-mail à l'inscription).
          setFieldErrors({});
          notifySuccess();
          toast.show("Compte créé — saisis le code reçu par e-mail", "success");
          router.replace({ pathname: "/verify-email", params: { email } });
        },
        // Erreurs par champ affichées inline (cf. `fieldErrors`). On ne toaste
        // QUE le message GLOBAL ; jamais de message révélant l'existence d'un
        // e-mail (anti-énumération côté backend + `parseRegisterErrors`).
        onError: (error) => {
          notifyError();
          const errs =
            error instanceof ApiError
              ? parseRegisterErrors(error.status, error.body)
              : { general: "La création du compte a échoué. Vérifie tes informations." };
          setFieldErrors(errs);
          if (errs.general) toast.show(errs.general, "error");
        },
      },
    );
  };

  // Efface les erreurs serveur dès que l'utilisateur modifie un champ (même
  // pattern que login.tsx).
  const onChangeField = (setter: (value: string) => void): ((value: string) => void) => {
    return (value) => {
      setFieldErrors((prev) => (Object.keys(prev).length ? {} : prev));
      setter(value);
    };
  };

  const fadeDuration = reduceMotion ? 0 : 280;

  // Déjà connecté (deep link gamestackr://register, course pendant
  // l'hydratation) : redirection immédiate — parité web (register.tsx).
  if (authStatus === "authenticated") {
    return <Redirect href={safeNext(next)} />;
  }

  return (
    <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
      <AuthBackground>
        <ScreenHeader showBack />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View entering={FadeIn.duration(fadeDuration)} className="px-4 py-6">
              {/* Wordmark */}
              <View className="mb-8 items-center">
                <AuthWordmark onPress={() => router.replace("/(app)/(tabs)")} size="large" />
                {/* Tagline — register uniquement (brief validé) */}
                <Text className="mt-3 text-center text-sm text-text-muted">
                  Tes jeux, tes créateurs, tes let's plays.
                </Text>
              </View>

              {/* Carte formulaire glass */}
              <AuthGlassCard>
                <View className="mb-4">
                  <Text className="mb-2 font-medium text-sm text-text-muted">
                    Nom d'utilisateur
                  </Text>
                  <TextInput
                    testID="register-username"
                    value={username}
                    onChangeText={onChangeField(setUsername)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="username"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => emailRef.current?.focus()}
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                  {fieldErrors.username ? (
                    <Text
                      testID="register-username-error"
                      accessibilityLiveRegion="polite"
                      className="mt-2 text-danger text-sm"
                    >
                      {fieldErrors.username}
                    </Text>
                  ) : null}
                </View>

                <View className="mb-4">
                  <Text className="mb-2 font-medium text-sm text-text-muted">Adresse e-mail</Text>
                  <TextInput
                    ref={emailRef}
                    testID="register-email"
                    value={email}
                    onChangeText={onChangeField(setEmail)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    autoComplete="email"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                  {fieldErrors.email ? (
                    <Text
                      testID="register-email-error"
                      accessibilityLiveRegion="polite"
                      className="mt-2 text-danger text-sm"
                    >
                      {fieldErrors.email}
                    </Text>
                  ) : null}
                </View>

                <View className="mb-4">
                  <Text className="mb-2 font-medium text-sm text-text-muted">Mot de passe</Text>
                  <TextInput
                    ref={passwordRef}
                    testID="register-password"
                    value={password}
                    onChangeText={onChangeField(setPassword)}
                    secureTextEntry
                    autoComplete="new-password"
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => confirmRef.current?.focus()}
                    placeholder="••••••••"
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                  <PasswordStrengthMeter password={password} />
                  {fieldErrors.password ? (
                    <Text
                      testID="register-password-error"
                      accessibilityLiveRegion="polite"
                      className="mt-2 text-danger text-sm"
                    >
                      {fieldErrors.password}
                    </Text>
                  ) : null}
                </View>

                <View>
                  <Text className="mb-2 font-medium text-sm text-text-muted">
                    Confirmer le mot de passe
                  </Text>
                  <TextInput
                    ref={confirmRef}
                    testID="register-confirm"
                    value={confirm}
                    onChangeText={onChangeField(setConfirm)}
                    secureTextEntry
                    autoComplete="new-password"
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                    placeholder="••••••••"
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                  {passwordsMismatch ? (
                    <Text className="mt-2 text-danger text-sm">
                      Les mots de passe ne correspondent pas.
                    </Text>
                  ) : null}
                </View>

                {/* Consentement actif obligatoire (RGPD art. 7). */}
                <Pressable
                  testID="register-accept-terms"
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: accepted }}
                  onPress={() => setAccepted((v) => !v)}
                  className="mt-5 flex-row items-start gap-2.5 active:opacity-70"
                >
                  <View
                    className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
                      accepted ? "border-accent-to bg-accent-to" : "border-white/20 bg-bg-elevated"
                    }`}
                  >
                    {/* color={colors.text} : le fond est toujours accent-to quand checked,
                        mais on évite le hex hardcodé #fff en faveur du token text. */}
                    {accepted ? <Check size={14} color={colors.text} strokeWidth={3} /> : null}
                  </View>
                  <Text className="flex-1 text-sm text-text-muted">
                    J'accepte les{" "}
                    <Text
                      className="text-accent"
                      onPress={() => void WebBrowser.openBrowserAsync(LEGAL_URLS.terms)}
                    >
                      CGU
                    </Text>{" "}
                    et la{" "}
                    <Text
                      className="text-accent"
                      onPress={() => void WebBrowser.openBrowserAsync(LEGAL_URLS.privacy)}
                    >
                      politique de confidentialité
                    </Text>
                    .
                  </Text>
                </Pressable>
                {fieldErrors.terms ? (
                  <Text
                    testID="register-terms-error"
                    accessibilityLiveRegion="polite"
                    className="mt-2 text-danger text-sm"
                  >
                    {fieldErrors.terms}
                  </Text>
                ) : null}

                {/* Erreur globale (throttle, panne réseau). Les erreurs par champ
                    s'affichent sous leur input respectif. */}
                {fieldErrors.general ? (
                  <Text
                    testID="register-error"
                    accessibilityLiveRegion="polite"
                    className="mt-3 text-danger text-sm"
                  >
                    {fieldErrors.general}
                  </Text>
                ) : null}

                <View className="mt-6">
                  <GradientButton
                    testID="register-submit"
                    label="Créer mon compte"
                    loading={register.isPending}
                    disabled={!canSubmit}
                    onPress={handleSubmit}
                  />
                </View>
              </AuthGlassCard>

              <Pressable
                accessibilityRole="link"
                onPress={() => router.replace("/login")}
                className="mt-6"
              >
                <Text className="text-center text-sm text-text-muted">
                  Déjà un compte ? <Text className="text-accent">Se connecter</Text>
                </Text>
              </Pressable>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </AuthBackground>
    </SafeAreaView>
  );
}
