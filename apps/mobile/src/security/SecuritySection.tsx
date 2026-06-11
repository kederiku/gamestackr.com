import { ChevronRight, KeyRound, ShieldCheck, ShieldOff } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "@/api/queries";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { TwoFactorManageModal, type TwoFactorManageMode } from "./TwoFactorManageModal";
import { TwoFactorSetupModal } from "./TwoFactorSetupModal";

/**
 * Section « Sécurité » du profil — changement de mot de passe + gestion 2FA.
 * L'état 2FA est lu via `useMe().two_factor_enabled` (source de vérité serveur,
 * pas de champ client dupliqué) : les modales invalident le cache `me`, donc
 * l'UI reflète l'état réel après activation/désactivation.
 */
export function SecuritySection() {
  const colors = useColors();
  const { data: user } = api.useMe();
  const twoFactorEnabled = user?.two_factor_enabled ?? false;

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [manageMode, setManageMode] = useState<TwoFactorManageMode | null>(null);

  return (
    <View className="mt-10">
      <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
        Sécurité
      </Text>
      <View className="overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated">
        <Pressable
          testID="security-change-password"
          accessibilityRole="button"
          accessibilityLabel="Changer le mot de passe"
          onPress={() => {
            tapLight();
            setPasswordOpen(true);
          }}
          className="flex-row items-center gap-3 px-4 py-3.5 active:bg-bg-chip"
        >
          <KeyRound size={18} color={colors.textMuted} strokeWidth={2} />
          <Text className="flex-1 font-medium text-base text-text">Changer le mot de passe</Text>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </Pressable>

        {twoFactorEnabled ? (
          <>
            {/* Row cliquable — "Double authentification active" ouvre la gestion
                des codes de récupération. Une row statique non-cliquable dans un
                groupe de rows cliquables crée une affordance brisée. */}
            <Pressable
              testID="security-2fa-status"
              accessibilityRole="button"
              accessibilityLabel="Gérer la double authentification"
              onPress={() => {
                tapLight();
                setManageMode("regenerate");
              }}
              className="flex-row items-center gap-3 border-bg-divider border-t px-4 py-3.5 active:bg-bg-chip"
            >
              <ShieldCheck size={18} color={colors.success} strokeWidth={2} />
              <View className="flex-1">
                <Text className="font-medium text-base text-text">
                  Double authentification active
                </Text>
                <Text className="mt-0.5 text-text-muted text-xs">
                  Ton compte est protégé par un code à usage unique.
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
            </Pressable>
            <Pressable
              testID="security-regenerate-codes"
              accessibilityRole="button"
              accessibilityLabel="Régénérer les codes de récupération"
              onPress={() => {
                tapLight();
                setManageMode("regenerate");
              }}
              className="flex-row items-center gap-3 border-bg-divider border-t px-4 py-3.5 active:bg-bg-chip"
            >
              <KeyRound size={18} color={colors.textMuted} strokeWidth={2} />
              <Text className="flex-1 font-medium text-base text-text">
                Régénérer les codes de récupération
              </Text>
              <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
            </Pressable>
          </>
        ) : (
          <Pressable
            testID="security-enable-2fa"
            accessibilityRole="button"
            accessibilityLabel="Activer la double authentification"
            onPress={() => {
              tapLight();
              setSetupOpen(true);
            }}
            className="flex-row items-center gap-3 border-bg-divider border-t px-4 py-3.5 active:bg-bg-chip"
          >
            <ShieldCheck size={18} color={colors.textMuted} strokeWidth={2} />
            <View className="flex-1">
              <Text className="font-medium text-base text-text">
                Activer la double authentification
              </Text>
              <Text className="mt-0.5 text-text-muted text-xs">
                Ajoute un code à usage unique à la connexion.
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
          </Pressable>
        )}
      </View>

      {/* Zone de danger séparée — l'action destructive "Désactiver la 2FA"
          est isolée du groupe principal pour ne pas être confondue avec les
          actions neutres. La bordure danger/30 prépare visuellement l'action
          irréversible, conformément au pattern "Zone de danger" du profil. */}
      {twoFactorEnabled ? (
        <View className="mt-3 overflow-hidden rounded-2xl border border-danger/30">
          <Pressable
            testID="security-disable-2fa"
            accessibilityRole="button"
            accessibilityLabel="Désactiver la double authentification"
            onPress={() => {
              tapLight();
              setManageMode("disable");
            }}
            className="flex-row items-center gap-3 bg-bg-elevated px-4 py-3.5 active:bg-bg-chip"
          >
            <ShieldOff size={18} color={colors.danger} strokeWidth={2} />
            <Text className="flex-1 font-medium text-base text-danger">Désactiver la 2FA</Text>
            <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
          </Pressable>
        </View>
      ) : null}

      <ChangePasswordModal visible={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <TwoFactorSetupModal visible={setupOpen} onClose={() => setSetupOpen(false)} />
      <TwoFactorManageModal
        mode={manageMode ?? "disable"}
        visible={manageMode !== null}
        onClose={() => setManageMode(null)}
      />
    </View>
  );
}
