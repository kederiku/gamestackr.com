import { View } from "react-native";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ContactForm } from "@/feedback/ContactForm";

/**
 * Écran « Contact » (`/contact`) — route non-tab (pattern favorites/history),
 * poussée depuis la section « À propos » du Profil. Le formulaire (et tout le
 * flow anti-spam) vit dans `src/feedback/ContactForm.tsx`.
 */
export default function ContactScreen() {
  return (
    <View className="flex-1 bg-bg">
      <ScreenHeader showBack title="Contact" />
      <ContactForm />
    </View>
  );
}
