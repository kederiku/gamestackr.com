import {
  feedbackErrorMessage,
  type ReportInput,
  submitWithFormToken,
} from "@gamestackr/api-client";
import {
  REPORT_CATEGORIES_BY_TARGET,
  REPORT_CATEGORY_LABELS,
  REPORT_TARGET_TITLES,
  type ReportCategory,
  type ReportTargetKind,
} from "@gamestackr/utils";
import { X } from "lucide-react-native";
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
import { Button } from "@/components/Button";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess, tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

/** Cible d'un signalement — pilote le titre, les catégories et le FK envoyé. */
export interface ReportTarget {
  kind: ReportTargetKind;
  id: number;
  /** Nom affiché de la cible (jeu, studio, vidéo) — contexte pour l'utilisateur. */
  label: string;
}

interface ReportModalProps {
  target: ReportTarget;
  visible: boolean;
  onClose: () => void;
}

/**
 * Modale de signalement — Modal RN natif (pattern CoverLightbox, pas de route
 * Expo Router) en bottom-sheet. Anti-spam : token au `visible=true` (enabled),
 * time-trap + retry via `submitWithFormToken`, `website: ""` en dur (pas de
 * honeypot rendu côté mobile).
 */
export function ReportModal({ target, visible, onClose }: ReportModalProps) {
  const toast = useToast();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data: me } = api.useMe();
  // Un token frais par ouverture de la modale (staleTime Infinity + gcTime 0).
  const tokenQuery = api.useFeedbackFormToken(visible);
  const submitReport = api.useSubmitReport();

  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Reset du formulaire à chaque ouverture (pattern CoverLightbox) — déps
  // limitées à `visible` pour ne pas effacer une saisie en cours si `me`
  // change pendant que la modale est ouverte.
  useEffect(() => {
    if (!visible) return;
    setCategory(null);
    setMessage("");
    setErrorMessage(null);
  }, [visible]);

  // Pré-remplissage NON destructif de l'e-mail pour l'utilisateur connecté —
  // champ restant éditable, on ne touche pas à une saisie déjà commencée
  // (même pattern que ContactForm).
  useEffect(() => {
    if (!me) return;
    setEmail((prev) => (prev ? prev : me.email));
  }, [me]);

  const categories = REPORT_CATEGORIES_BY_TARGET[target.kind];
  const messageRequired = category === "OTHER";

  // Fermeture inerte pendant la soumission (backdrop, bouton, back Android) :
  // fermer en plein POST perdrait l'issue de l'envoi (succès comme erreur).
  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handleSubmit = async () => {
    if (category === null) {
      setErrorMessage("Choisis une catégorie.");
      return;
    }
    if (messageRequired && message.trim().length === 0) {
      setErrorMessage("Décris le problème pour un signalement « Autre ».");
      return;
    }
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const trimmedMessage = message.trim();
      const trimmedEmail = email.trim();
      // EXACTEMENT une cible non-nulle : seul le FK du kind courant est envoyé
      // (les clefs `undefined` sont omises par JSON.stringify).
      const input: Omit<ReportInput, "form_token"> = {
        game: target.kind === "game" ? target.id : undefined,
        company: target.kind === "company" ? target.id : undefined,
        video: target.kind === "video" ? target.id : undefined,
        category,
        ...(trimmedMessage ? { message: trimmedMessage } : {}),
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
        website: "",
      };
      await submitWithFormToken(tokenQuery, (formToken) =>
        submitReport.mutateAsync({ ...input, form_token: formToken }),
      );
      notifySuccess();
      toast.show("Merci pour ton signalement", "success");
      onClose();
    } catch (error) {
      notifyError();
      setErrorMessage(feedbackErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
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
          accessibilityLabel="Fermer le signalement"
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
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1">
                <Text accessibilityRole="header" className="font-bold text-lg text-text">
                  {REPORT_TARGET_TITLES[target.kind]}
                </Text>
                <Text className="mt-1 text-sm text-text-muted" numberOfLines={1}>
                  {target.label}
                </Text>
              </View>
              <Pressable
                testID="report-close"
                onPress={handleClose}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Fermer"
                accessibilityState={{ disabled: submitting }}
                className="size-9 items-center justify-center rounded-full bg-bg-chip active:opacity-70"
              >
                <X size={18} color={colors.textMuted} strokeWidth={2.5} />
              </Pressable>
            </View>

            {/* Catégories — radios stylés (une seule sélection). */}
            <View accessibilityRole="radiogroup" className="mt-5 gap-2">
              {categories.map((cat) => {
                const selected = category === cat;
                return (
                  <Pressable
                    key={cat}
                    testID={`report-category-${cat}`}
                    accessibilityRole="radio"
                    accessibilityLabel={REPORT_CATEGORY_LABELS[cat]}
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      tapLight();
                      setCategory(cat);
                    }}
                    className={`flex-row items-center gap-3 rounded-xl border px-4 py-3 active:opacity-80 ${
                      selected
                        ? "border-accent-to bg-accent-muted/20"
                        : "border-bg-divider bg-bg-elevated"
                    }`}
                  >
                    <View
                      className={`size-5 items-center justify-center rounded-full border-2 ${
                        selected ? "border-accent-to" : "border-bg-divider"
                      }`}
                    >
                      {selected ? <View className="size-2.5 rounded-full bg-accent-to" /> : null}
                    </View>
                    <Text className="flex-1 font-medium text-sm text-text">
                      {REPORT_CATEGORY_LABELS[cat]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View className="mt-5">
              <Text className="mb-2 font-medium text-sm text-text-muted">
                {messageRequired ? "Message" : "Message (optionnel)"}
              </Text>
              <TextInput
                testID="report-message"
                accessibilityLabel={messageRequired ? "Message" : "Message (optionnel)"}
                value={message}
                onChangeText={setMessage}
                maxLength={2000}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholder="Décris le problème…"
                placeholderTextColor={colors.textDim}
                className="min-h-[96px] rounded-xl bg-bg-elevated px-4 py-3 text-base text-text"
              />
            </View>

            <View className="mt-4">
              <Text className="mb-2 font-medium text-sm text-text-muted">E-mail (optionnel)</Text>
              <TextInput
                testID="report-email"
                accessibilityLabel="E-mail (optionnel)"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                placeholder="Pour te tenir au courant"
                placeholderTextColor={colors.textDim}
                className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
              />
            </View>

            {errorMessage ? (
              <Text
                testID="report-error"
                accessibilityLiveRegion="polite"
                className="mt-3 text-danger text-sm"
              >
                {errorMessage}
              </Text>
            ) : null}

            <View className="mt-6">
              <Button
                testID="report-submit"
                label="Envoyer le signalement"
                loading={submitting}
                disabled={category === null || submitting}
                onPress={() => void handleSubmit()}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
