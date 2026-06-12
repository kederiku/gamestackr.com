import { CONTACT_PATH, LEGAL_URLS } from "@gamestackr/constants";
import Constants from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  AlertTriangle,
  Bookmark,
  ChevronRight,
  History,
  LogOut,
  Mail,
  Shield,
  Trash2,
  UserRound,
} from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api/queries";
import { useAuthStore } from "@/auth/store";
import { Button } from "@/components/Button";
import { ThemeSegmented } from "@/components/ThemeSegmented";
import { useToast } from "@/components/Toast";
import { apiErrorMessage } from "@/lib/apiErrorMessage";
import { notifyError, notifySuccess, tapLight, tapMedium } from "@/lib/haptics";
import { usePreferencesStore } from "@/lib/preferences";
import { GRADIENT_COLORS, GRADIENT_END, GRADIENT_START } from "@/lib/theme";
import { useColors } from "@/lib/useThemeSync";
import { SecuritySection } from "@/security/SecuritySection";

const APP_VERSION = Constants.expoConfig?.version ?? "—";

// Liens légaux — URLs centralisées dans @gamestackr/constants (source unique
// web ↔ mobile). Ouverts dans le navigateur in-app (expo-web-browser) : les
// pages web sont la source canonique, zéro duplication de contenu dans le bundle.
const LEGAL_LINKS: { label: string; url: string }[] = [
  { label: "Politique de confidentialité", url: LEGAL_URLS.privacy },
  { label: "Conditions générales d'utilisation", url: LEGAL_URLS.terms },
  { label: "Mentions légales", url: LEGAL_URLS.legalNotice },
  { label: "Cookies", url: LEGAL_URLS.cookies },
];

export default function ProfileScreen() {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const logout = useAuthStore((s) => s.logout);
  const toast = useToast();
  const { data: user, isLoading, isError, refetch } = api.useMe();
  const hapticsEnabled = usePreferencesStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = usePreferencesStore((s) => s.setHapticsEnabled);
  const colors = useColors();
  const deleteAccount = api.useDeleteAccount();
  // Suppression de compte : confirmation inline (Alert ne peut pas saisir un
  // mot de passe sur Android) → on affiche un champ mot de passe + confirmation.
  const [deleteConfirming, setDeleteConfirming] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  const isAnonymous = status === "unauthenticated";

  const handleLogin = () => {
    router.push({ pathname: "/login", params: { next: "/(app)/(tabs)/profile" } });
  };

  const openLegal = (url: string) => {
    tapMedium();
    void WebBrowser.openBrowserAsync(url);
  };

  const handleLogout = () => {
    tapMedium();
    Alert.alert("Se déconnecter", "Voulez-vous vraiment vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Se déconnecter",
        style: "destructive",
        onPress: () => {
          void logout();
          toast.show("Déconnecté", "success");
        },
      },
    ]);
  };

  const handleConfirmDelete = () => {
    if (deletePassword.length === 0) return; // défense en profondeur (bouton déjà disabled)
    deleteAccount.mutate(
      { password: deletePassword },
      {
        onSuccess: () => {
          notifySuccess();
          toast.show("Compte supprimé", "success");
          // auth.logout() (dans le hook) a déjà mis status=unauthenticated ;
          // on force la navigation pour une transition déterministe.
          router.replace("/login");
        },
        onError: (error) => {
          notifyError();
          // Message serveur précis si dispo (ex. « Mot de passe incorrect. »),
          // sinon repli générique — parité avec notify.error(err) côté web.
          toast.show(apiErrorMessage(error, "Échec de la suppression"), "error");
        },
      },
    );
  };

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-bg">
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="px-4 pt-4">
          <Text className="font-bold text-2xl text-text">Profil</Text>

          {/* Section compte */}
          {isAnonymous ? (
            <Animated.View
              entering={FadeIn.duration(300)}
              className="mt-8 items-center rounded-2xl border border-bg-divider bg-bg-elevated px-6 py-8"
            >
              <View className="mb-3 size-14 items-center justify-center rounded-full bg-bg-chip">
                <UserRound size={28} color={colors.textMuted} strokeWidth={1.8} />
              </View>
              <Text className="font-bold text-lg text-text">Vous n'êtes pas connecté</Text>
              <Text className="mt-1 text-center text-sm text-text-muted">
                Connectez-vous pour retrouver votre profil et vos préférences.
              </Text>
              <View className="mt-5 w-full">
                <Button label="Se connecter" onPress={handleLogin} />
              </View>
            </Animated.View>
          ) : isLoading ? null : isError && !user ? (
            <Animated.View
              entering={FadeIn.duration(300)}
              className="mt-8 items-center rounded-2xl border border-bg-divider bg-bg-elevated px-6 py-8"
            >
              <View className="mb-3 size-14 items-center justify-center rounded-full bg-bg-chip">
                <AlertTriangle size={28} color={colors.textMuted} strokeWidth={1.8} />
              </View>
              <Text className="font-bold text-lg text-text">Impossible de charger le profil</Text>
              <Text className="mt-1 text-center text-sm text-text-muted">
                Vérifiez votre connexion et réessayez.
              </Text>
              <View className="mt-5 w-full">
                <Button label="Réessayer" onPress={() => void refetch()} />
              </View>
            </Animated.View>
          ) : user ? (
            <Animated.View entering={FadeIn.duration(400)} className="mt-8 items-center">
              <LinearGradient
                colors={[...GRADIENT_COLORS]}
                start={GRADIENT_START}
                end={GRADIENT_END}
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View className="h-[88px] w-[88px] items-center justify-center rounded-full bg-bg-elevated">
                  <Text className="font-bold text-4xl text-text">
                    {user.username.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              </LinearGradient>

              <Text className="mt-4 font-bold text-2xl text-text">{user.username}</Text>
              {user.email ? (
                <View className="mt-1 flex-row items-center gap-1.5">
                  <Mail size={12} color={colors.textMuted} strokeWidth={2} />
                  <Text className="text-sm text-text-muted">{user.email}</Text>
                </View>
              ) : null}
              {user.is_staff ? (
                <View className="mt-3 flex-row items-center gap-1.5 rounded-full bg-accent-muted/30 px-3 py-1">
                  <Shield size={12} color={colors.accentTo} strokeWidth={2.5} />
                  <Text className="font-semibold text-accent text-xs uppercase tracking-wider">
                    Admin
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          ) : null}

          {/* Section « Mon compte » — paramètres du compte (rectification des
           *  infos perso + export RGPD des données). Parité avec la page web
           *  /profile/settings ; écran poussé comme history.tsx. */}
          {!isAnonymous ? (
            <View className="mt-10">
              <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
                Mon compte
              </Text>
              <View className="overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated">
                <Pressable
                  testID="profile-account-settings"
                  accessibilityRole="link"
                  accessibilityLabel="Paramètres du compte"
                  onPress={() => {
                    tapLight();
                    router.push("/settings");
                  }}
                  className="flex-row items-center gap-3 px-4 py-3.5 active:bg-bg-chip"
                >
                  <UserRound size={18} color={colors.textMuted} strokeWidth={2} />
                  <View className="flex-1">
                    <Text className="font-medium text-base text-text">Paramètres du compte</Text>
                    <Text className="mt-0.5 text-text-muted text-xs">
                      Mes informations, export de mes données.
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Section « Mon activité » — favoris + historique (remote-only).
           *  Masquée pour l'anonyme : ces écrans poussent au login de toute
           *  façon, autant ne pas exposer des entrées vides. */}
          {!isAnonymous ? (
            <View className="mt-10">
              <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
                Mon activité
              </Text>
              <View className="overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated">
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Ma file"
                  onPress={() => {
                    tapLight();
                    router.push("/favorites");
                  }}
                  className="flex-row items-center gap-3 px-4 py-3.5 active:bg-bg-chip"
                >
                  <Bookmark size={18} color={colors.textMuted} strokeWidth={2} />
                  <Text className="flex-1 font-medium text-base text-text">Ma file</Text>
                  <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
                </Pressable>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel="Mon historique"
                  onPress={() => {
                    tapLight();
                    router.push("/history");
                  }}
                  className="flex-row items-center gap-3 border-bg-divider border-t px-4 py-3.5 active:bg-bg-chip"
                >
                  <History size={18} color={colors.textMuted} strokeWidth={2} />
                  <Text className="flex-1 font-medium text-base text-text">Mon historique</Text>
                  <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Section sécurité — mot de passe + 2FA (connecté uniquement). */}
          {!isAnonymous && user ? <SecuritySection /> : null}

          {/* Section paramètres */}
          <View className="mt-10">
            <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
              Paramètres
            </Text>
            <View className="overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated">
              <View className="flex-row items-center justify-between px-4 py-3.5">
                <View className="flex-1 pr-3">
                  <Text className="font-medium text-base text-text">Retours haptiques</Text>
                  <Text className="mt-0.5 text-text-muted text-xs">Vibrations légères au tap.</Text>
                </View>
                <Switch
                  value={hapticsEnabled}
                  onValueChange={(v) => void setHapticsEnabled(v)}
                  trackColor={{ false: colors.bgChip, true: colors.accentTo }}
                  thumbColor="#f5f5f5"
                />
              </View>
              <View className="border-bg-divider border-t px-4 py-3.5">
                <Text className="mb-2 font-medium text-base text-text">Thème</Text>
                <ThemeSegmented />
                <Text className="mt-2 text-text-muted text-xs">
                  Auto suit le réglage de votre téléphone.
                </Text>
              </View>
            </View>
          </View>

          {/* Section à propos */}
          <View className="mt-8">
            <Text className="mb-3 font-semibold text-sm text-text-muted uppercase tracking-wider">
              À propos
            </Text>
            <View className="overflow-hidden rounded-2xl border border-bg-divider bg-bg-elevated">
              <View className="flex-row items-center justify-between border-bg-divider border-b px-4 py-3.5">
                <Text className="font-medium text-base text-text">Version</Text>
                <Text className="text-sm text-text-muted">{APP_VERSION}</Text>
              </View>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Contact"
                onPress={() => {
                  tapLight();
                  router.push(CONTACT_PATH);
                }}
                className="flex-row items-center justify-between px-4 py-3.5 active:bg-bg-chip"
              >
                <View className="flex-row items-center gap-3">
                  <Mail size={18} color={colors.textMuted} strokeWidth={2} />
                  <Text className="font-medium text-base text-text">Contact</Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
              </Pressable>
              {LEGAL_LINKS.map((link) => (
                <Pressable
                  key={link.url}
                  accessibilityRole="link"
                  accessibilityLabel={link.label}
                  onPress={() => openLegal(link.url)}
                  className="flex-row items-center justify-between border-bg-divider border-t px-4 py-3.5 active:bg-bg-chip"
                >
                  <Text className="font-medium text-base text-text">{link.label}</Text>
                  <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
                </Pressable>
              ))}
            </View>
          </View>

          {/* Logout (uniquement si connecté) */}
          {!isAnonymous && user ? (
            <View className="mt-8">
              <Pressable
                testID="logout-button"
                accessibilityRole="button"
                accessibilityLabel="Se déconnecter"
                onPress={handleLogout}
                className="flex-row items-center justify-center gap-2 rounded-xl border border-bg-chip bg-bg-elevated py-3 active:opacity-70"
              >
                <LogOut size={18} color={colors.text} strokeWidth={2} />
                <Text className="font-semibold text-base text-text">Se déconnecter</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Danger zone — suppression de compte (RGPD art. 17 + exigence
           *  App Store / Play Store). Confirmation par mot de passe inline. */}
          {!isAnonymous && user ? (
            <View className="mt-8">
              <Text className="mb-3 font-semibold text-danger text-sm uppercase tracking-wider">
                Zone de danger
              </Text>
              {deleteConfirming ? (
                <View className="rounded-2xl border border-danger/40 bg-danger/5 p-4">
                  <Text className="text-sm text-text-muted">
                    Cette action supprime définitivement ton compte et toutes les données associées
                    (historique, consentements). Saisis ton mot de passe pour confirmer.
                  </Text>
                  <TextInput
                    testID="delete-password"
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                    secureTextEntry
                    autoCapitalize="none"
                    placeholder="Mot de passe"
                    placeholderTextColor={colors.textDim}
                    className="mt-3 h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                  <View className="mt-3 flex-row gap-2">
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setDeleteConfirming(false);
                        setDeletePassword("");
                      }}
                      className="flex-1 items-center justify-center rounded-xl border border-bg-chip bg-bg-elevated py-3 active:opacity-70"
                    >
                      <Text className="font-semibold text-base text-text">Annuler</Text>
                    </Pressable>
                    <Pressable
                      testID="delete-account-confirm"
                      accessibilityRole="button"
                      accessibilityLabel="Supprimer définitivement"
                      disabled={deletePassword.length === 0 || deleteAccount.isPending}
                      onPress={handleConfirmDelete}
                      className="flex-1 items-center justify-center rounded-xl bg-danger py-3 active:opacity-80 disabled:opacity-50"
                    >
                      <Text className="font-semibold text-base text-white">Supprimer</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  testID="delete-account-button"
                  accessibilityRole="button"
                  accessibilityLabel="Supprimer mon compte"
                  onPress={() => {
                    tapMedium();
                    setDeleteConfirming(true);
                  }}
                  className="flex-row items-center justify-center gap-2 rounded-xl border border-danger/40 bg-danger/5 py-3 active:opacity-70"
                >
                  <Trash2 size={18} color={colors.danger} strokeWidth={2} />
                  <Text className="font-semibold text-base text-danger">Supprimer mon compte</Text>
                </Pressable>
              )}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
