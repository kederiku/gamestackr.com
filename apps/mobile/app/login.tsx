import { LEGAL_URLS } from "@gamestackr/constants";
import { type Href, Redirect, useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Eye, EyeOff } from "lucide-react-native";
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
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { safeNext } from "@/auth/safeNext";
import { useAuthStore } from "@/auth/store";
import { AuthBackground } from "@/components/AuthBackground";
import { AuthGlassCard } from "@/components/AuthGlassCard";
import { AuthWordmark } from "@/components/AuthWordmark";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess, tapLight } from "@/lib/haptics";
import { useReduceMotionEnabled } from "@/lib/useReduceMotionEnabled";
import { useColors } from "@/lib/useThemeSync";
import { TwoFactorLoginForm } from "@/security/TwoFactorLoginForm";

export default function LoginScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const toast = useToast();
  const colors = useColors();
  const reduceMotion = useReduceMotionEnabled();
  const passwordRef = useRef<TextInput>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Token de session 2FA en attente — vit UNIQUEMENT en mémoire (jamais en
  // SecureStore ni dans un log). Sa présence bascule l'écran sur l'étape code.
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const login = api.useLogin();
  const acceptTerms = api.useAcceptTerms();
  const authStatus = useAuthStore((s) => s.status);

  // Succès final (login direct OU complétion 2FA) : repli RGPD comptes legacy
  // (idempotent côté serveur, fire-and-forget) + navigation. Aligné sur le web.
  const onAuthenticated = () => {
    acceptTerms.mutate({ document_type: "terms" });
    acceptTerms.mutate({ document_type: "privacy" });
    notifySuccess();
    toast.show("Connecté", "success");
    router.replace(safeNext(next));
  };

  const handleSubmit = () => {
    // Garde double-submit : onSubmitEditing (clavier "done") + bouton peuvent
    // déclencher deux mutations concurrentes.
    if (login.isPending) return;
    setErrorMessage(null);
    login.mutate(
      { username, password },
      {
        onSuccess: (result) => {
          // 2FA active : AUCUNE session posée — on garde le pendingToken en
          // mémoire et on bascule l'UI sur l'étape de saisie du code.
          if (result.status === "2fa_required") {
            setPendingToken(result.pendingToken);
            return;
          }
          onAuthenticated();
        },
        onError: () => {
          notifyError();
          // Erreur inline + toast : le toast disparaît après 2.5s, l'inline
          // reste visible tant que l'utilisateur n'a pas modifié les champs.
          setErrorMessage("Identifiants incorrects");
          toast.show("Identifiants incorrects", "error");
        },
      },
    );
  };

  const togglePasswordVisible = () => {
    tapLight();
    setPasswordVisible((v) => !v);
  };

  const onChangeCredential = (setter: (value: string) => void): ((value: string) => void) => {
    return (value) => {
      if (errorMessage) setErrorMessage(null);
      setter(value);
    };
  };

  // Durée d'animation : 0 si reduce motion activé, sinon durée normale.
  const fadeDuration = reduceMotion ? 0 : 280;

  // Déjà connecté (deep link gamestackr://login, course pendant l'hydratation
  // depuis FavoriteButton…) : redirection immédiate vers la cible sanitisée —
  // parité web (login.tsx). Le statut "loading" n'est PAS redirigé : on laisse
  // l'hydratation trancher (et l'écran rester utilisable pour un anonyme).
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
            <View className="px-4 py-6">
              {pendingToken ? (
                // Étape 2FA — fade in depuis le bas pour signaler la progression
                <Animated.View entering={FadeInDown.duration(fadeDuration)}>
                  <AuthGlassCard>
                    {/* Retour in-flow : on efface seulement le pendingToken — l'écran
                        login reste monté, les identifiants saisis sont conservés. */}
                    <TwoFactorLoginForm
                      pendingToken={pendingToken}
                      username={username}
                      onBack={() => setPendingToken(null)}
                      onSuccess={onAuthenticated}
                    />
                  </AuthGlassCard>
                </Animated.View>
              ) : (
                <Animated.View entering={FadeIn.duration(fadeDuration)}>
                  {/* Wordmark */}
                  <View className="mb-8 items-center">
                    <AuthWordmark onPress={() => router.replace("/(app)/(tabs)")} size="large" />
                    {/* Tagline — login uniquement (brief validé) */}
                    <Text className="mt-3 text-center text-sm text-text-muted">
                      Tes jeux, tes créateurs, tes let's plays.
                    </Text>
                  </View>

                  {/* Carte formulaire glass */}
                  <AuthGlassCard>
                    {/* Champ nom d'utilisateur */}
                    <View className="mb-4">
                      <Text className="mb-2 font-medium text-sm text-text-muted">
                        Nom d'utilisateur
                      </Text>
                      <TextInput
                        testID="login-username"
                        value={username}
                        onChangeText={onChangeCredential(setUsername)}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoFocus
                        autoComplete="username"
                        textContentType="username"
                        returnKeyType="next"
                        blurOnSubmit={false}
                        onSubmitEditing={() => passwordRef.current?.focus()}
                        placeholder="admin"
                        placeholderTextColor={colors.textDim}
                        className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                      />
                    </View>

                    {/* Champ mot de passe */}
                    <View>
                      <Text className="mb-2 font-medium text-sm text-text-muted">Mot de passe</Text>
                      <View className="relative">
                        <TextInput
                          ref={passwordRef}
                          testID="login-password"
                          value={password}
                          onChangeText={onChangeCredential(setPassword)}
                          secureTextEntry={!passwordVisible}
                          autoComplete="password"
                          textContentType="password"
                          returnKeyType="done"
                          onSubmitEditing={handleSubmit}
                          placeholder="••••••••"
                          placeholderTextColor={colors.textDim}
                          className="h-12 rounded-xl bg-bg-elevated px-4 pr-12 text-base text-text"
                        />
                        <Pressable
                          testID="login-password-toggle"
                          accessibilityRole="button"
                          accessibilityLabel={
                            passwordVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"
                          }
                          accessibilityState={{ selected: passwordVisible }}
                          onPress={togglePasswordVisible}
                          hitSlop={8}
                          className="absolute top-0 right-0 h-12 w-12 items-center justify-center"
                        >
                          {passwordVisible ? (
                            <EyeOff size={20} color={colors.textMuted} strokeWidth={2} />
                          ) : (
                            <Eye size={20} color={colors.textMuted} strokeWidth={2} />
                          )}
                        </Pressable>
                      </View>
                      {errorMessage ? (
                        <Text accessibilityLiveRegion="polite" className="mt-2 text-danger text-sm">
                          {errorMessage}
                        </Text>
                      ) : null}
                    </View>

                    <Pressable
                      testID="login-to-forgot-password"
                      accessibilityRole="link"
                      onPress={() => router.push("/forgot-password" as Href)}
                      hitSlop={8}
                      className="mt-4 self-end py-2 px-1"
                    >
                      <Text className="text-accent text-sm">Mot de passe oublié ?</Text>
                    </Pressable>

                    <View className="mt-6">
                      <GradientButton
                        testID="login-submit"
                        label="Se connecter"
                        loading={login.isPending}
                        onPress={handleSubmit}
                      />
                    </View>
                  </AuthGlassCard>

                  <Pressable
                    testID="login-to-register"
                    accessibilityRole="link"
                    onPress={() => router.push("/register" as Href)}
                    className="mt-6"
                  >
                    <Text className="text-center text-sm text-text-muted">
                      Pas de compte ? <Text className="text-accent">S'inscrire</Text>
                    </Text>
                  </Pressable>

                  {/* Rappel RGPD — la connexion enregistre le consentement CGU +
                      confidentialité (repli comptes legacy, cf. onAuthenticated) :
                      le rappel doit figurer là où le consentement est posé.
                      Pages ouvertes dans le navigateur in-app (source canonique
                      web, URLs centralisées dans @gamestackr/constants). */}
                  <Text className="mt-4 px-4 text-center text-text-dim text-xs leading-relaxed">
                    En vous connectant, vous acceptez nos{" "}
                    <Text
                      testID="login-legal-terms"
                      className="text-accent"
                      onPress={() => void WebBrowser.openBrowserAsync(LEGAL_URLS.terms)}
                    >
                      CGU
                    </Text>{" "}
                    et notre{" "}
                    <Text
                      testID="login-legal-privacy"
                      className="text-accent"
                      onPress={() => void WebBrowser.openBrowserAsync(LEGAL_URLS.privacy)}
                    >
                      politique de confidentialité
                    </Text>
                    .
                  </Text>
                </Animated.View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </AuthBackground>
    </SafeAreaView>
  );
}
