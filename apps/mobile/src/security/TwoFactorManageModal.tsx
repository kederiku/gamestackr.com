import { ShieldOff, X } from "lucide-react-native";
import { useEffect, useState } from "react";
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
import { notifyError, notifySuccess, tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { OtpField } from "./OtpField";
import { RecoveryCodeField } from "./RecoveryCodeField";
import { RecoveryCodesPanel } from "./RecoveryCodesPanel";

/** Action gérée par la modale : désactiver la 2FA ou régénérer les codes. */
export type TwoFactorManageMode = "disable" | "regenerate";

interface TwoFactorManageModalProps {
  mode: TwoFactorManageMode;
  visible: boolean;
  onClose: () => void;
}

/**
 * Réauthentification 2FA pour deux actions sensibles : désactiver la 2FA
 * (`useTotpDisable`) ou régénérer les codes de récupération
 * (`useRegenerateRecoveryCodes`). Les deux demandent le mot de passe + un code
 * TOTP (ou un code de récupération en repli). La régénération affiche ensuite
 * les nouveaux codes UNE fois.
 */
export function TwoFactorManageModal({ mode, visible, onClose }: TwoFactorManageModalProps) {
  const toast = useToast();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const disable = api.useTotpDisable();
  const regenerate = api.useRegenerateRecoveryCodes();

  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [newCodes, setNewCodes] = useState<string[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isPending = disable.isPending || regenerate.isPending;
  const trimmedRecovery = recoveryCode.trim();
  const secondFactorOk = useRecovery ? trimmedRecovery.length > 0 : code.length === 6;
  const canSubmit = password.length > 0 && secondFactorOk && !isPending;

  useEffect(() => {
    if (!visible) return;
    setPassword("");
    setCode("");
    setRecoveryCode("");
    setUseRecovery(false);
    setNewCodes(null);
    setErrorMessage(null);
  }, [visible]);

  const handleClose = () => {
    if (isPending) return;
    onClose();
  };

  // Payload commun aux deux mutations (réauth).
  const buildPayload = () =>
    useRecovery ? { password, recovery_code: trimmedRecovery } : { password, code };

  const handleSubmit = () => {
    if (!canSubmit) return;
    setErrorMessage(null);
    const onError = () => {
      notifyError();
      setErrorMessage("Mot de passe ou code invalide.");
    };

    if (mode === "disable") {
      disable.mutate(buildPayload(), {
        onSuccess: () => {
          notifySuccess();
          toast.show("Double authentification désactivée", "success");
          onClose();
        },
        onError,
      });
    } else {
      regenerate.mutate(buildPayload(), {
        onSuccess: (data) => {
          notifySuccess();
          setNewCodes(data.recovery_codes);
        },
        onError,
      });
    }
  };

  const title = mode === "disable" ? "Désactiver la 2FA" : "Régénérer les codes de récupération";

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
          className="absolute inset-0 bg-black/60"
        />
        <View className="max-h-[90%] rounded-t-3xl border border-bg-divider bg-bg">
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
                {newCodes ? "Nouveaux codes de récupération" : title}
              </Text>
              <Pressable
                testID="totp-manage-close"
                onPress={handleClose}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Fermer"
                className="size-9 items-center justify-center rounded-full bg-bg-chip active:opacity-70"
              >
                <X size={18} color={colors.textMuted} strokeWidth={2.5} />
              </Pressable>
            </View>

            {newCodes ? (
              <View className="mt-5">
                <RecoveryCodesPanel codes={newCodes} />
                <View className="mt-6">
                  <GradientButton
                    testID="totp-manage-done"
                    label="J'ai sauvegardé mes codes"
                    onPress={onClose}
                  />
                </View>
              </View>
            ) : (
              <View className="mt-5">
                {/* Bandeau d'avertissement pré-action — distinct selon le mode.
                    Disable : conséquence sécurité irréversible.
                    Regenerate : invalidation immédiate des anciens codes. */}
                {mode === "disable" ? (
                  <View className="mb-4 flex-row items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3">
                    <ShieldOff size={18} color={colors.danger} strokeWidth={2} />
                    <Text className="flex-1 text-sm text-text">
                      Désactiver la 2FA rendra ton compte moins sécurisé. Seul ton mot de passe
                      protégera l'accès.
                    </Text>
                  </View>
                ) : (
                  <View className="mb-4 flex-row items-start gap-2 rounded-xl border border-bg-divider bg-bg-elevated px-4 py-3">
                    <Text className="flex-1 text-sm text-text-muted">
                      Les anciens codes de récupération seront invalidés immédiatement.
                    </Text>
                  </View>
                )}
                <Text className="text-sm text-text-muted">
                  {mode === "disable"
                    ? "Confirme ton identité pour désactiver la double authentification."
                    : "Confirme ton identité pour régénérer tes codes."}
                </Text>

                <View className="mt-4">
                  <Text className="mb-2 font-medium text-sm text-text-muted">Mot de passe</Text>
                  <TextInput
                    testID="totp-manage-password"
                    accessibilityLabel="Mot de passe"
                    value={password}
                    onChangeText={(v) => {
                      if (errorMessage) setErrorMessage(null);
                      setPassword(v);
                    }}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                </View>

                <View className="mt-4">
                  {useRecovery ? (
                    <RecoveryCodeField
                      testID="totp-manage-recovery"
                      value={recoveryCode}
                      onChangeText={(v) => {
                        if (errorMessage) setErrorMessage(null);
                        setRecoveryCode(v);
                      }}
                    />
                  ) : (
                    <OtpField
                      testID="totp-manage-code"
                      label="Code de l'application"
                      value={code}
                      onChangeText={(v) => {
                        if (errorMessage) setErrorMessage(null);
                        setCode(v);
                      }}
                    />
                  )}
                </View>

                <Pressable
                  testID="totp-manage-toggle-mode"
                  accessibilityRole="button"
                  onPress={() => {
                    tapLight();
                    setErrorMessage(null);
                    setUseRecovery((v) => !v);
                  }}
                  className="mt-3"
                >
                  <Text className="text-sm text-accent">
                    {useRecovery
                      ? "Utiliser un code de l'application"
                      : "Utiliser un code de récupération"}
                  </Text>
                </Pressable>

                {errorMessage ? (
                  <Text
                    testID="totp-manage-error"
                    accessibilityLiveRegion="polite"
                    className="mt-3 text-danger text-sm"
                  >
                    {errorMessage}
                  </Text>
                ) : null}

                <View className="mt-6">
                  <GradientButton
                    testID="totp-manage-submit"
                    label={mode === "disable" ? "Désactiver" : "Régénérer les codes"}
                    loading={isPending}
                    disabled={!canSubmit}
                    onPress={handleSubmit}
                  />
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
