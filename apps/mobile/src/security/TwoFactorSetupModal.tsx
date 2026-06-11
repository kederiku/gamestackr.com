import type { TwoFactorSetup } from "@gamestackr/api-client";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { ExternalLink, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { CopyableValue } from "./CopyableValue";
import { OtpField } from "./OtpField";
import { RecoveryCodesPanel } from "./RecoveryCodesPanel";

interface TwoFactorSetupModalProps {
  visible: boolean;
  onClose: () => void;
}

// Phases internes du flux d'activation.
type Phase = "loading" | "scan" | "done";

// 400 du backend à la confirmation : soit le mot de passe est faux
// (`{ detail: "Mot de passe incorrect." }`), soit le code TOTP ne correspond
// pas (`{ detail: "Code invalide ou expiré." }`). On oriente l'utilisateur
// vers le bon champ ; tout le reste retombe sur un message générique.
function confirmError(error: unknown): string {
  const detail = (error as { body?: { detail?: string } } | undefined)?.body?.detail;
  if (typeof detail === "string" && detail.toLowerCase().includes("mot de passe")) {
    return "Mot de passe incorrect.";
  }
  return "Code invalide. Vérifie l'heure de ton téléphone et réessaie.";
}

/**
 * Activation de la 2FA TOTP — bottom-sheet en 3 phases :
 * 1. `loading` : on appelle `useTotpSetup` (POST) qui renvoie secret + QR.
 * 2. `scan` : QR (data-URL, pas de lib front) + secret copiable + lien
 *    tap-to-open (l'authentificateur est souvent sur le même téléphone) +
 *    saisie du premier code ET du mot de passe → `useTotpConfirm`.
 * 3. `done` : affichage UNIQUE des codes de récupération.
 *
 * La confirmation exige le mot de passe en plus du code : c'est une
 * réauthentification anti-verrouillage qui empêche d'activer la 2FA depuis une
 * session volée (le backend renvoie 400 « Mot de passe incorrect » sinon).
 *
 * Le secret comme le mot de passe ne sont jamais loggués ni persistés ; ils
 * vivent dans l'état du composant le temps de la modale et disparaissent à la
 * fermeture.
 */
export function TwoFactorSetupModal({ visible, onClose }: TwoFactorSetupModalProps) {
  const toast = useToast();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const totpSetup = api.useTotpSetup();
  const totpConfirm = api.useTotpConfirm();

  const passwordRef = useRef<TextInput>(null);

  const [phase, setPhase] = useState<Phase>("loading");
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Indique si l'utilisateur a appuyé sur le CTA "J'ai sauvegardé mes codes" —
  // utilisé pour conditionner l'alerte de fermeture accidentelle en phase 'done'.
  const [codesSaved, setCodesSaved] = useState(false);

  // Démarre le setup à l'ouverture. 409 = 2FA déjà active (course possible) :
  // on ferme proprement avec un message. `visible` est le seul trigger
  // volontaire — relancer sur les autres déps (mutation, toast, onClose)
  // régénérerait un secret à chaque render.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `visible` est le trigger volontaire (un setup par ouverture).
  useEffect(() => {
    if (!visible) return;
    setPhase("loading");
    setSetup(null);
    setCode("");
    setPassword("");
    setRecoveryCodes([]);
    setErrorMessage(null);
    setCodesSaved(false);
    totpSetup.mutate(undefined, {
      onSuccess: (data) => {
        setSetup(data);
        setPhase("scan");
      },
      onError: () => {
        notifyError();
        toast.show("Impossible de démarrer l'activation", "error");
        onClose();
      },
    });
  }, [visible]);

  // Pendant l'affichage des codes de récupération, si l'utilisateur n'a pas
  // encore confirmé la sauvegarde, on affiche une alerte pour éviter la perte
  // accidentelle. Le bouton CTA "J'ai sauvegardé mes codes" bypasse l'alerte.
  const handleClose = () => {
    if (totpSetup.isPending || totpConfirm.isPending) return;
    if (phase === "done" && !codesSaved) {
      Alert.alert(
        "Quitter ?",
        "Assure-toi d'avoir sauvegardé tes codes de récupération. Ils ne seront plus affichés.",
        [
          { text: "Annuler", style: "cancel" },
          {
            text: "Quitter",
            style: "destructive",
            onPress: () => {
              setPassword("");
              onClose();
            },
          },
        ],
      );
      return;
    }
    // On efface le mot de passe explicitement à la fermeture (jamais persisté).
    setPassword("");
    onClose();
  };

  const handleConfirm = () => {
    if (totpConfirm.isPending || code.length !== 6 || password.length === 0) return;
    setErrorMessage(null);
    totpConfirm.mutate(
      { code, password },
      {
        onSuccess: (data) => {
          notifySuccess();
          // Le mot de passe a rempli son rôle de réauth : on le vide aussitôt.
          setPassword("");
          setRecoveryCodes(data.recovery_codes);
          setPhase("done");
        },
        // Le backend renvoie 400 « Mot de passe incorrect » si le mot de passe
        // est faux, ou si le code TOTP ne correspond pas. On distingue les deux
        // pour orienter l'utilisateur.
        onError: (error) => {
          notifyError();
          setErrorMessage(confirmError(error));
        },
      },
    );
  };

  const openAuthenticator = () => {
    if (!setup) return;
    tapLight();
    // L'URI otpauth:// est gérée par l'app d'authentification installée
    // (Google Authenticator, Authy, 1Password…). openURL throw s'il n'y a pas
    // de handler → on retombe sur la copie manuelle du secret.
    Linking.openURL(setup.provisioning_uri).catch(() => {
      toast.show("Aucune app d'authentification détectée — copie le secret", "info");
    });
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
                {phase === "done" ? "Codes de récupération" : "Activer la double authentification"}
              </Text>
              <Pressable
                testID="totp-setup-close"
                onPress={handleClose}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Fermer"
                className="size-9 items-center justify-center rounded-full bg-bg-chip active:opacity-70"
              >
                <X size={18} color={colors.textMuted} strokeWidth={2.5} />
              </Pressable>
            </View>

            {/* Indicateur de phase — visible en scan et done.
                3 étapes : Scan (1) → Confirmer (2) → Codes (3).
                Étapes complètes = bg-accent-to, futures = bg-bg-chip. */}
            {phase !== "loading" ? (
              <View className="mt-4 flex-row gap-2">
                {/* Étape 1 : Scan — toujours active */}
                <View className="h-1 flex-1 rounded-full bg-accent-to" />
                {/* Étape 2 : Confirmer — active en done */}
                <View
                  className={`h-1 flex-1 rounded-full ${phase === "done" ? "bg-accent-to" : "bg-bg-chip"}`}
                />
                {/* Étape 3 : Codes — active uniquement en done */}
                <View
                  className={`h-1 flex-1 rounded-full ${phase === "done" ? "bg-accent-to" : "bg-bg-chip"}`}
                />
              </View>
            ) : null}

            {phase === "loading" ? (
              <View testID="totp-setup-loading" className="items-center py-12">
                <ActivityIndicator color={colors.accentTo} />
                <Text className="mt-3 text-sm text-text-muted">
                  Génération de la clé de sécurité…
                </Text>
              </View>
            ) : null}

            {phase === "scan" && setup ? (
              <View className="mt-5">
                {/* BLOC 1 : Ajouter à votre application */}
                <Text className="mb-3 font-semibold text-sm uppercase tracking-wider text-text-muted">
                  1. Ajouter à votre application
                </Text>

                {/* Option A : depuis cet appareil (otpauth://) */}
                <Pressable
                  testID="totp-open-authenticator"
                  accessibilityRole="button"
                  accessibilityLabel="Ouvrir mon application d'authentification"
                  onPress={openAuthenticator}
                  className="flex-row items-center justify-center gap-2 rounded-xl border border-bg-divider bg-bg-elevated py-3 active:opacity-70"
                >
                  <ExternalLink size={18} color={colors.accentTo} strokeWidth={2} />
                  <Text className="font-semibold text-base text-text">Depuis cet appareil</Text>
                </Pressable>

                {/* Séparateur OU visuel */}
                <View className="my-4 flex-row items-center gap-3">
                  <View className="h-px flex-1 bg-bg-divider" />
                  <Text className="text-xs text-text-dim">ou</Text>
                  <View className="h-px flex-1 bg-bg-divider" />
                </View>

                {/* Option B : depuis un autre appareil (QR code) */}
                <Text className="mb-3 text-sm text-text-muted">
                  Depuis un autre appareil — scanne ce QR code :
                </Text>
                <View className="items-center">
                  <View className="rounded-2xl bg-white p-3">
                    <Image
                      testID="totp-qr"
                      accessibilityLabel="QR code de configuration 2FA"
                      source={{ uri: setup.qr_png }}
                      style={{ width: 180, height: 180 }}
                      contentFit="contain"
                    />
                  </View>
                </View>

                <Text className="mt-4 mb-2 font-medium text-sm text-text-muted">
                  Ou saisis cette clé manuellement
                </Text>
                <CopyableValue
                  testID="totp-secret"
                  value={setup.secret}
                  copyLabel="Copier la clé secrète"
                />

                {/* BLOC 2 : Confirmer la configuration */}
                <Text className="mt-6 mb-3 font-semibold text-sm uppercase tracking-wider text-text-muted">
                  2. Confirmer la configuration
                </Text>

                <OtpField
                  testID="totp-confirm-code"
                  label="Code de vérification"
                  value={code}
                  hint="Saisis le code à 6 chiffres généré par ton application."
                  returnKeyType="next"
                  onChangeText={(v) => {
                    if (errorMessage) setErrorMessage(null);
                    setCode(v);
                  }}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />

                {/* Réauthentification anti-verrouillage : le mot de passe empêche
                    d'activer la 2FA depuis une session volée. Le texte d'aide
                    explique l'intention sans jargon technique. */}
                <View className="mt-4">
                  <Text className="mb-1 font-medium text-sm text-text-muted">Mot de passe</Text>
                  <Text className="mb-2 text-xs text-text-dim">
                    Pour confirmer que c'est bien toi qui actives la 2FA.
                  </Text>
                  <TextInput
                    ref={passwordRef}
                    testID="totp-confirm-password"
                    accessibilityLabel="Mot de passe"
                    value={password}
                    onChangeText={(v) => {
                      if (errorMessage) setErrorMessage(null);
                      setPassword(v);
                    }}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="current-password"
                    returnKeyType="done"
                    onSubmitEditing={handleConfirm}
                    placeholder="••••••••"
                    placeholderTextColor={colors.textDim}
                    className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
                  />
                </View>

                {errorMessage ? (
                  <Text
                    testID="totp-confirm-error"
                    accessibilityLiveRegion="polite"
                    className="mt-3 text-danger text-sm"
                  >
                    {errorMessage}
                  </Text>
                ) : null}

                <View className="mt-6">
                  <GradientButton
                    testID="totp-confirm-submit"
                    label="Activer la 2FA"
                    loading={totpConfirm.isPending}
                    disabled={code.length !== 6 || password.length === 0}
                    onPress={handleConfirm}
                  />
                </View>
              </View>
            ) : null}

            {phase === "done" ? (
              <View className="mt-5">
                <RecoveryCodesPanel codes={recoveryCodes} />
                <View className="mt-6">
                  <GradientButton
                    testID="totp-done"
                    label="J'ai sauvegardé mes codes"
                    onPress={() => {
                      setCodesSaved(true);
                      onClose();
                    }}
                  />
                </View>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
