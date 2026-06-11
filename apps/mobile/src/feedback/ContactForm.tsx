import {
  type ContactMessageInput,
  feedbackErrorMessage,
  submitWithFormToken,
} from "@gamestackr/api-client";
import { CheckCircle2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { api } from "@/api/queries";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Toast";
import { notifyError, notifySuccess } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

/**
 * Formulaire de contact (`/contact`) — ouvert aux anonymes, anti-spam par
 * form token + time-trap (cf. `submitWithFormToken`). Pas de honeypot rendu
 * côté mobile : `website: ""` est envoyé en dur dans le payload (seul un bot
 * web remplirait le champ caché).
 */
export function ContactForm() {
  const toast = useToast();
  const colors = useColors();
  const { data: me } = api.useMe();
  // Un token frais par montage de l'écran (staleTime Infinity + gcTime 0).
  const tokenQuery = api.useFeedbackFormToken(true);
  const submitContact = api.useSubmitContact();

  const emailRef = useRef<TextInput>(null);
  const subjectRef = useRef<TextInput>(null);
  const messageRef = useRef<TextInput>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Pré-remplissage pour l'utilisateur connecté — champs restant éditables,
  // on ne touche pas à une saisie déjà commencée.
  useEffect(() => {
    if (!me) return;
    setName((prev) => (prev ? prev : me.username));
    setEmail((prev) => (prev ? prev : me.email));
  }, [me]);

  const canSubmit =
    name.trim().length > 0 && email.trim().length > 0 && message.trim().length > 0 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const trimmedSubject = subject.trim();
      const input: Omit<ContactMessageInput, "form_token"> = {
        name: name.trim(),
        email: email.trim(),
        ...(trimmedSubject ? { subject: trimmedSubject } : {}),
        message: message.trim(),
        website: "",
      };
      await submitWithFormToken(tokenQuery, (formToken) =>
        submitContact.mutateAsync({ ...input, form_token: formToken }),
      );
      notifySuccess();
      toast.show("Message envoyé", "success");
      setSubmitted(true);
    } catch (error) {
      notifyError();
      const msg = feedbackErrorMessage(error);
      setErrorMessage(msg);
      toast.show(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <View className="mb-3 size-14 items-center justify-center rounded-full bg-bg-chip">
          <CheckCircle2 size={28} color={colors.success} strokeWidth={1.8} />
        </View>
        <Text accessibilityLiveRegion="polite" className="text-center font-bold text-lg text-text">
          Merci pour ton message !
        </Text>
        <Text className="mt-2 text-center text-sm text-text-muted">
          On te répond dès que possible à l'adresse indiquée.
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 }}
      >
        <Text className="text-sm text-text-muted">
          Une question, une suggestion ou un souci ? Écris-nous, on lit tout.
        </Text>

        <View className="mt-6">
          <Text className="mb-2 font-medium text-sm text-text-muted">Nom</Text>
          <TextInput
            testID="contact-name"
            accessibilityLabel="Nom"
            value={name}
            onChangeText={setName}
            maxLength={100}
            autoComplete="name"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => emailRef.current?.focus()}
            placeholder="Ton nom"
            placeholderTextColor={colors.textDim}
            className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
          />
        </View>

        <View className="mt-4">
          <Text className="mb-2 font-medium text-sm text-text-muted">Adresse e-mail</Text>
          <TextInput
            ref={emailRef}
            testID="contact-email"
            accessibilityLabel="Adresse e-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => subjectRef.current?.focus()}
            placeholder="toi@exemple.com"
            placeholderTextColor={colors.textDim}
            className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
          />
        </View>

        <View className="mt-4">
          <Text className="mb-2 font-medium text-sm text-text-muted">Sujet (optionnel)</Text>
          <TextInput
            ref={subjectRef}
            testID="contact-subject"
            accessibilityLabel="Sujet (optionnel)"
            value={subject}
            onChangeText={setSubject}
            maxLength={200}
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => messageRef.current?.focus()}
            placeholder="De quoi veux-tu parler ?"
            placeholderTextColor={colors.textDim}
            className="h-12 rounded-xl bg-bg-elevated px-4 text-base text-text"
          />
        </View>

        <View className="mt-4">
          <Text className="mb-2 font-medium text-sm text-text-muted">Message</Text>
          <TextInput
            ref={messageRef}
            testID="contact-message"
            accessibilityLabel="Message"
            value={message}
            onChangeText={setMessage}
            maxLength={5000}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
            placeholder="Ton message…"
            placeholderTextColor={colors.textDim}
            className="min-h-[140px] rounded-xl bg-bg-elevated px-4 py-3 text-base text-text"
          />
        </View>

        {errorMessage ? (
          <Text
            testID="contact-error"
            accessibilityLiveRegion="polite"
            className="mt-3 text-danger text-sm"
          >
            {errorMessage}
          </Text>
        ) : null}

        <View className="mt-6">
          <Button
            testID="contact-submit"
            label="Envoyer"
            loading={submitting}
            disabled={!canSubmit}
            onPress={() => void handleSubmit()}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
