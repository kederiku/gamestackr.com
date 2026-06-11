import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { Eye, EyeOff, Gamepad2 } from "lucide-react-native";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess, tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { TwoFactorLoginForm } from "@/security/TwoFactorLoginForm";

/** Sanitise le `?next=` reçu (potentiellement via deep link non fiable) : on
 *  n'accepte qu'un chemin interne commençant par "/" sans "//" — sinon repli
 *  sur la home, pour éviter toute redirection vers une destination externe. */
function safeNext(raw: string | undefined): Href {
  if (!raw?.startsWith("/") || raw.startsWith("//")) {
    return "/(app)/(tabs)" as Href;
  }
  return raw as Href;
}

export default function LoginScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const toast = useToast();
  const colors = useColors();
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

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top", "bottom"]}>
      <ScreenHeader showBack />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <View className="flex-1 justify-center px-4">
          {pendingToken ? (
            <Animated.View entering={FadeIn.duration(250)}>
              <TwoFactorLoginForm pendingToken={pendingToken} onSuccess={onAuthenticated} />
            </Animated.View>
          ) : (
            <>
              {/* Logo */}
              <View className="mb-10 items-center">
                <View className="mb-3 h-16 w-16 items-center justify-center rounded-2xl bg-bg-elevated border border-bg-divider">
                  <Gamepad2 size={36} color={colors.accentTo} strokeWidth={2} />
                </View>
                <Text className="font-bold text-3xl text-text">Gamestackr</Text>
                <Text className="mt-1 text-text-muted text-sm">Votre catalogue de jeux</Text>
              </View>

              {/* Form */}
              <View className="mb-4">
                <Text className="mb-2 font-medium text-sm text-text-muted">Nom d'utilisateur</Text>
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
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
