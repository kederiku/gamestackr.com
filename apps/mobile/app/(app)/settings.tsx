import { File, Paths } from "expo-file-system";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { Download, UserRound } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import { notifyError, notifySuccess, tapMedium } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

// Même nom de fichier que le téléchargement web (profile.settings.tsx) pour
// que l'utilisateur retrouve le même export quel que soit le device.
const EXPORT_FILENAME = "gamestackr-mes-donnees.json";

/**
 * Écran `/settings` — paramètres du compte (parité avec la page web
 * `/profile/settings`, hors sécurité/suppression qui restent sur le Profil).
 *
 * Droits RGPD exerçables in-app :
 *   - rectification (art. 16) : éditer prénom / nom / e-mail via
 *     `api.useUpdateProfile` (PATCH /v1/me/) — le hook réécrit le cache `me`
 *     au succès, et le formulaire se resynchronise dessus (même pattern que
 *     le web) ;
 *   - accès / portabilité (art. 15/20) : « Télécharger mes données » via
 *     `api.useExportData` → JSON écrit dans le cache (expo-file-system) puis
 *     share sheet natif (expo-sharing) — l'équivalent mobile du Blob +
 *     `<a download>` du web.
 *
 * REMOTE-only : l'anonyme voit un appel à se connecter (pattern history.tsx).
 * Poussé depuis la section « Mon compte » du Profil.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const isAnonymous = status === "unauthenticated";
  const toast = useToast();
  const colors = useColors();

  const { data: user } = api.useMe();
  const updateProfile = api.useUpdateProfile();
  const exportData = api.useExportData();

  const lastNameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);

  const [form, setForm] = useState({ first_name: "", last_name: "", email: "" });

  // Resync le formulaire dès que l'utilisateur est chargé — et après un update
  // réussi : useUpdateProfile réécrit le cache ["me"], donc `user` change et
  // l'effet rejoue (même mécanique que le web profile.settings.tsx).
  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name ?? "",
        last_name: user.last_name ?? "",
        email: user.email ?? "",
      });
    }
  }, [user]);

  const handleSave = () => {
    if (updateProfile.isPending) return;
    updateProfile.mutate(form, {
      onSuccess: () => {
        notifySuccess();
        toast.show("Profil mis à jour", "success");
      },
      onError: (err) => {
        notifyError();
        // Message serveur précis si dispo (e-mail déjà pris, format invalide…).
        toast.show(apiErrorMessage(err, "La mise à jour a échoué"), "error");
      },
    });
  };

  const handleExport = () => {
    if (exportData.isPending) return;
    tapMedium();
    exportData.mutate(undefined, {
      onSuccess: async (data) => {
        try {
          // Dispo du partage vérifiée AVANT d'écrire quoi que ce soit : pas de
          // fichier de données perso créé pour rien.
          if (!(await Sharing.isAvailableAsync())) {
            notifyError();
            toast.show("Partage indisponible sur cet appareil", "error");
            return;
          }
          // JSON → fichier TEMPORAIRE dans le cache → share sheet natif. La
          // share sheet copie le contenu vers la cible choisie : le fichier
          // source est supprimé ensuite (limitation de conservation RGPD —
          // aucune copie des données perso ne reste dans le sandbox).
          const file = new File(Paths.cache, EXPORT_FILENAME);
          try {
            file.create({ overwrite: true });
            file.write(JSON.stringify(data, null, 2));
            await Sharing.shareAsync(file.uri, {
              mimeType: "application/json",
              UTI: "public.json",
              dialogTitle: "Mes données gamestackr",
            });
            notifySuccess();
          } finally {
            try {
              file.delete();
            } catch {
              // Fichier déjà absent — rien à nettoyer.
            }
          }
        } catch {
          notifyError();
          toast.show("L'export a échoué", "error");
        }
      },
      onError: (err) => {
        notifyError();
        toast.show(apiErrorMessage(err, "L'export a échoué"), "error");
      },
    });
  };

  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader showBack title="Paramètres du compte" />

      {isAnonymous ? (
        <View className="px-4 pt-4">
          <EmptyState
            icon={UserRound}
            title="Connecte-toi pour gérer ton compte"
            description="Tes informations personnelles et l'export de tes données sont liés à ton compte."
            action={<Button label="Se connecter" onPress={() => router.push("/login")} />}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 }}
          >
            {/* Rectification (art. 16) */}
            <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
              Mes informations
            </Text>
            <Text className="mb-4 text-sm text-text-muted">
              Mets à jour tes informations personnelles.
            </Text>

            <View>
              <Text className="mb-2 font-medium text-sm text-text-muted">Prénom</Text>
              <TextInput
                testID="settings-first-name"
                accessibilityLabel="Prénom"
                value={form.first_name}
                onChangeText={(v) => setForm((f) => ({ ...f, first_name: v }))}
                autoComplete="given-name"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => lastNameRef.current?.focus()}
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
            </View>

            <View className="mt-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">Nom</Text>
              <TextInput
                ref={lastNameRef}
                testID="settings-last-name"
                accessibilityLabel="Nom"
                value={form.last_name}
                onChangeText={(v) => setForm((f) => ({ ...f, last_name: v }))}
                autoComplete="family-name"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => emailRef.current?.focus()}
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
            </View>

            <View className="mt-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">Adresse e-mail</Text>
              <TextInput
                ref={emailRef}
                testID="settings-email"
                accessibilityLabel="Adresse e-mail"
                value={form.email}
                onChangeText={(v) => setForm((f) => ({ ...f, email: v }))}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                returnKeyType="done"
                onSubmitEditing={handleSave}
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
            </View>

            <View className="mt-6">
              <GradientButton
                testID="settings-save"
                label="Enregistrer"
                loading={updateProfile.isPending}
                onPress={handleSave}
              />
            </View>

            {/* Export (art. 15 / 20) */}
            <Text className="mt-10 mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
              Télécharger mes données
            </Text>
            <Text className="text-sm text-text-muted">
              Récupère une copie de tes données personnelles (profil, historique de visionnage,
              consentements) au format JSON.
            </Text>
            <Pressable
              testID="settings-export"
              accessibilityRole="button"
              accessibilityLabel="Télécharger mes données"
              accessibilityState={{ disabled: exportData.isPending, busy: exportData.isPending }}
              disabled={exportData.isPending}
              onPress={handleExport}
              className="mt-4 flex-row items-center justify-center gap-2 rounded-xl border border-bg-chip bg-bg-elevated py-3 active:opacity-70 disabled:opacity-50"
            >
              {exportData.isPending ? (
                <ActivityIndicator color={colors.accentTo} />
              ) : (
                <Download size={18} color={colors.text} strokeWidth={2} />
              )}
              <Text className="font-semibold text-base text-text">Télécharger mes données</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
