import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { Gamepad2 } from "lucide-react-native";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLogin } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

export default function LoginScreen() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const toast = useToast();
  const colors = useColors();
  const passwordRef = useRef<TextInput>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const login = useLogin();

  const handleSubmit = () => {
    login.mutate(
      { username, password },
      {
        onSuccess: () => {
          notifySuccess();
          toast.show("Connecté", "success");
          const target = (next ?? "/(app)/(tabs)") as Href;
          router.replace(target);
        },
        onError: () => {
          notifyError();
          toast.show("Identifiants incorrects", "error");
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
        <View className="flex-1 justify-center px-4">
          {/* Logo */}
          <View className="mb-10 items-center">
            <View className="mb-3 h-16 w-16 items-center justify-center rounded-2xl bg-bg-elevated">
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
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => passwordRef.current?.focus()}
              placeholder="admin"
              placeholderTextColor="#525252"
              className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
            />
          </View>

          <View>
            <Text className="mb-2 font-medium text-sm text-text-muted">Mot de passe</Text>
            <TextInput
              ref={passwordRef}
              testID="login-password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              placeholder="••••••••"
              placeholderTextColor="#525252"
              className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
            />
          </View>

          <View className="mt-8">
            <GradientButton
              testID="login-submit"
              label="Se connecter"
              loading={login.isPending}
              onPress={handleSubmit}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
