import { X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { GradientButton } from "@/components/GradientButton";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { PasswordStrengthMeter } from "./PasswordStrengthMeter";

interface ChangePasswordModalProps {
  visible: boolean;
  onClose: () => void;
}

// 400 du backend : mauvais mot de passe actuel ou nouveau trop faible
// (`{ new_password: [...] }` ou `{ current_password: [...] }`).
function changePasswordError(error: unknown): string {
  const body = (
    error as { body?: { new_password?: string[]; current_password?: string[] } } | undefined
  )?.body;
  if (Array.isArray(body?.current_password) && body.current_password.length > 0) {
    return "Mot de passe actuel incorrect.";
  }
  if (Array.isArray(body?.new_password) && body.new_password.length > 0) {
    return body.new_password.join(" ");
  }
  return "La modification a échoué. Vérifie tes saisies.";
}

/**
 * Changement de mot de passe du compte connecté — bottom-sheet (pattern
 * ReportModal). Le web reste connecté après le changement (pas de re-login) ;
 * on ferme et on confirme via toast.
 */
export function ChangePasswordModal({ visible, onClose }: ChangePasswordModalProps) {
  const toast = useToast();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const newPasswordRef = useRef<TextInput>(null);
  const changePassword = api.useChangePassword();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Reset à chaque ouverture (pattern ReportModal).
  useEffect(() => {
    if (!visible) return;
    setCurrentPassword("");
    setNewPassword("");
    setErrorMessage(null);
  }, [visible]);

  const canSubmit =
    currentPassword.length > 0 && newPassword.length > 0 && !changePassword.isPending;

  const handleClose = () => {
    if (changePassword.isPending) return;
    onClose();
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    setErrorMessage(null);
    changePassword.mutate(
      { current_password: currentPassword, new_password: newPassword },
      {
        onSuccess: () => {
          notifySuccess();
          toast.show("Mot de passe modifié", "success");
          onClose();
        },
        onError: (error) => {
          notifyError();
          setErrorMessage(changePasswordError(error));
        },
      },
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 justify-end"
      >
        <Pressable
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="Fermer"
          accessibilityState={{ disabled: changePassword.isPending }}
          className="absolute inset-0 bg-black/60"
        />
        <View className="max-h-[85%] rounded-t-3xl border border-bg-divider bg-bg">
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 20,
              paddingBottom: insets.bottom + 20,
            }}
          >
            <View className="flex-row items-center justify-between">
              <Text accessibilityRole="header" className="font-bold text-lg text-text">
                Changer le mot de passe
              </Text>
              <Pressable
                testID="change-password-close"
                onPress={handleClose}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Fermer"
                className="size-9 items-center justify-center rounded-full bg-bg-chip active:opacity-70"
              >
                <X size={18} color={colors.textMuted} strokeWidth={2.5} />
              </Pressable>
            </View>

            <View className="mt-5">
              <Text className="mb-2 font-medium text-sm text-text-muted">Mot de passe actuel</Text>
              <TextInput
                testID="change-password-current"
                value={currentPassword}
                onChangeText={(v) => {
                  if (errorMessage) setErrorMessage(null);
                  setCurrentPassword(v);
                }}
                secureTextEntry
                autoComplete="current-password"
                autoCapitalize="none"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => newPasswordRef.current?.focus()}
                placeholder="••••••••"
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
            </View>

            <View className="mt-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">Nouveau mot de passe</Text>
              <TextInput
                ref={newPasswordRef}
                testID="change-password-new"
                value={newPassword}
                onChangeText={(v) => {
                  if (errorMessage) setErrorMessage(null);
                  setNewPassword(v);
                }}
                secureTextEntry
                autoComplete="new-password"
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                placeholder="••••••••"
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
              <PasswordStrengthMeter password={newPassword} />
            </View>

            {errorMessage ? (
              <Text
                testID="change-password-error"
                accessibilityLiveRegion="polite"
                className="mt-3 text-danger text-sm"
              >
                {errorMessage}
              </Text>
            ) : null}

            <View className="mt-6">
              <GradientButton
                testID="change-password-submit"
                label="Mettre à jour"
                loading={changePassword.isPending}
                disabled={!canSubmit}
                onPress={handleSubmit}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
