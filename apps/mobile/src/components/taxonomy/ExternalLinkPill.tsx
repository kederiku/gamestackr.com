import { ExternalLink } from "lucide-react-native";
import { Linking, Pressable, Text } from "react-native";
import { tapLight } from "@/lib/haptics";
import { useColors } from "@/lib/useThemeSync";

interface ExternalLinkPillProps {
  /** Libellé FR du lien ("Site officiel", "Wikipédia"…). */
  label: string;
  url: string;
}

/**
 * Pill « lien externe » — ouvre l'URL dans le navigateur système. Pattern
 * repris du bouton « Voir sur YouTube » de l'écran creator (icône + label
 * sur fond chip). Utilisé par le hub studio pour le lien Site officiel
 * (external_links kind OFFICIAL — parité avec le CTA du StudioHero web).
 */
export function ExternalLinkPill({ label, url }: ExternalLinkPillProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => {
        tapLight();
        void Linking.openURL(url);
      }}
      className="flex-row items-center gap-1.5 self-start rounded-full bg-bg-chip px-3 py-1.5 active:opacity-70"
    >
      <ExternalLink size={14} color={colors.text} strokeWidth={2} />
      <Text className="font-medium text-sm text-text">{label}</Text>
    </Pressable>
  );
}
