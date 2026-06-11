import { LEGAL_URLS } from "@gamestackr/constants";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Check, Gamepad2 } from "lucide-react-native";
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
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { PasswordStrengthMeter } from "@/security/PasswordStrengthMeter";

export default function RegisterScreen() {
  const router = useRouter();
  const toast = useToast();
  const colors = useColors();
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const register = api.useRegister();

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
          notifySuccess();
          toast.show("Compte créé — saisis le code reçu par e-mail", "success");
          router.replace({ pathname: "/verify-email", params: { email } });
        },
        onError: () => {
          notifyError();
          toast.show("La création du compte a échoué", "error");
        },
      },
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top", "bottom"]}>
      <ScreenHeader showBack />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
          <View className="px-4 py-8">
            <View className="mb-8 items-center">
              <View className="mb-3 h-16 w-16 items-center justify-center rounded-2xl bg-bg-elevated">
                <Gamepad2 size={36} color={colors.accentTo} strokeWidth={2} />
              </View>
              <Text className="font-bold text-3xl text-text">Créer un compte</Text>
              <Text className="mt-1 text-text-muted text-sm">Rejoins Gamestackr</Text>
            </View>

            <View className="mb-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">Nom d'utilisateur</Text>
              <TextInput
                testID="register-username"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => emailRef.current?.focus()}
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
            </View>

            <View className="mb-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">Adresse e-mail</Text>
              <TextInput
                ref={emailRef}
                testID="register-email"
                value={email}
                onChangeText={setEmail}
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
            </View>

            <View className="mb-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">Mot de passe</Text>
              <TextInput
                ref={passwordRef}
                testID="register-password"
                value={password}
                onChangeText={setPassword}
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
            </View>

            <View>
              <Text className="mb-2 font-medium text-sm text-text-muted">
                Confirmer le mot de passe
              </Text>
              <TextInput
                ref={confirmRef}
                testID="register-confirm"
                value={confirm}
                onChangeText={setConfirm}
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

            <View className="mt-6">
              <GradientButton
                testID="register-submit"
                label="Créer mon compte"
                loading={register.isPending}
                disabled={!canSubmit}
                onPress={handleSubmit}
              />
            </View>

            <Pressable
              accessibilityRole="link"
              onPress={() => router.replace("/login")}
              className="mt-6"
            >
              <Text className="text-center text-sm text-text-muted">
                Déjà un compte ? <Text className="text-accent">Se connecter</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
