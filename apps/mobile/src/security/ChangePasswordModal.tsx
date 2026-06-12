import { useRouter } from "expo-router";
import { Eye, EyeOff, X } from "lucide-react-native";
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
import { useAuthStore } from "@/auth/store";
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
 * ReportModal).
 *
 * Différence MAJEURE avec le web : sur mobile le backend RÉVOQUE la session
 * Bearer courante au changement (refresh blacklistés + borne
 * `sessions_invalidated_at`). Le Bearer actuel deviendrait donc invalide au
 * prochain refresh (~15 min) → déconnexion surprise différée. Pour l'éviter, on
 * ré-établit immédiatement une session fraîche en rejouant le login avec le
 * username courant + le NOUVEAU mot de passe déjà saisi (le hook `useLogin`
 * pose des tokens neufs en SecureStore). Si la réauth échoue (ou username
 * indisponible), on déconnecte explicitement et on renvoie vers `/login` avec
 * un message clair plutôt que de laisser une session zombie.
 */
export function ChangePasswordModal({ visible, onClose }: ChangePasswordModalProps) {
  const router = useRouter();
  const toast = useToast();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const newPasswordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const changePassword = api.useChangePassword();
  const login = api.useLogin();
  const { data: me } = api.useMe();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Reset à chaque ouverture (pattern ReportModal).
  useEffect(() => {
    if (!visible) return;
    setCurrentPassword("");
    setNewPassword("");
    setConfirm("");
    setPasswordVisible(false);
    setErrorMessage(null);
  }, [visible]);

  // Détection de mismatch côté client (pattern register.tsx + web
  // ChangePasswordForm) : on n'affiche l'erreur qu'une fois la confirmation
  // entamée, et on bloque la soumission tant qu'elle ne correspond pas.
  const mismatch = confirm.length > 0 && newPassword !== confirm;

  // `login.isPending` couvre la phase de réauth post-changement (on enchaîne les
  // deux mutations) : on garde l'UI verrouillée jusqu'à la session fraîche.
  const isWorking = changePassword.isPending || login.isPending;
  const canSubmit =
    currentPassword.length > 0 &&
    newPassword.length > 0 &&
    confirm.length > 0 &&
    !mismatch &&
    !isWorking;

  const handleClose = () => {
    if (isWorking) return;
    onClose();
  };

  // Le backend a révoqué la session : faute de pouvoir la rafraîchir, on
  // déconnecte proprement et on renvoie vers le login avec un message clair.
  const fallbackToLogin = () => {
    void useAuthStore.getState().logout();
    onClose();
    toast.show("Mot de passe modifié — reconnecte-toi", "info");
    router.replace("/login");
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    setErrorMessage(null);
    // Capturé maintenant : les champs sont reset à la fermeture de la modale.
    const username = me?.username;
    const freshPassword = newPassword;
    changePassword.mutate(
      { current_password: currentPassword, new_password: freshPassword },
      {
        onSuccess: () => {
          // Pas d'username connu → impossible de rejouer le login : repli logout.
          if (!username) {
            notifySuccess();
            fallbackToLogin();
            return;
          }
          // Réauth immédiate avec le nouveau mot de passe pour remplacer le
          // Bearer révoqué par des tokens neufs (useLogin → establishSession).
          login.mutate(
            { username, password: freshPassword },
            {
              onSuccess: (result) => {
                notifySuccess();
                // `useLogin` ne throw PAS quand la 2FA est active : il résout
                // avec `{ status: "2fa_required" }` SANS poser de session. Si on
                // ne traitait que `onError`, un compte 2FA se retrouverait sans
                // session ré-établie ET sans redirection (le Bearer courant est
                // révoqué par le changement). On bascule donc sur le repli
                // déconnexion + /login dès que le statut n'est pas "authenticated".
                if (result.status !== "authenticated") {
                  fallbackToLogin();
                  return;
                }
                toast.show("Mot de passe modifié", "success");
                onClose();
              },
              // Réauth impossible (réseau, identifiants rejetés) : on ne laisse
              // pas une session zombie, on déconnecte et on renvoie au login.
              onError: () => {
                notifySuccess();
                fallbackToLogin();
              },
            },
          );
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
          accessibilityState={{ disabled: isWorking }}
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
                accessibilityLabel="Mot de passe actuel"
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
              {/* Toggle œil (pattern login.tsx) : un seul état pour les deux
                  champs nouveau + confirmation — révéler l'un sans l'autre
                  n'aiderait pas à vérifier visuellement la correspondance. */}
              <View className="relative">
                <TextInput
                  ref={newPasswordRef}
                  testID="change-password-new"
                  accessibilityLabel="Nouveau mot de passe"
                  value={newPassword}
                  onChangeText={(v) => {
                    if (errorMessage) setErrorMessage(null);
                    setNewPassword(v);
                  }}
                  secureTextEntry={!passwordVisible}
                  autoComplete="new-password"
                  autoCapitalize="none"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => confirmRef.current?.focus()}
                  placeholder="••••••••"
                  placeholderTextColor={colors.textDim}
                  className="h-12 rounded-xl bg-bg-elevated px-4 pr-12 text-base text-text"
                />
                <Pressable
                  testID="change-password-visibility"
                  accessibilityRole="button"
                  accessibilityLabel={
                    passwordVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"
                  }
                  accessibilityState={{ selected: passwordVisible }}
                  onPress={() => setPasswordVisible((v) => !v)}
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
              <PasswordStrengthMeter password={newPassword} />
            </View>

            <View className="mt-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">
                Confirmer le nouveau mot de passe
              </Text>
              <TextInput
                ref={confirmRef}
                testID="change-password-confirm"
                accessibilityLabel="Confirmer le nouveau mot de passe"
                value={confirm}
                onChangeText={(v) => {
                  if (errorMessage) setErrorMessage(null);
                  setConfirm(v);
                }}
                secureTextEntry={!passwordVisible}
                autoComplete="new-password"
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                placeholder="••••••••"
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
              {mismatch ? (
                <Text
                  testID="change-password-mismatch"
                  accessibilityLiveRegion="polite"
                  className="mt-2 text-danger text-sm"
                >
                  Les mots de passe ne correspondent pas.
                </Text>
              ) : null}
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
                loading={isWorking}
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
